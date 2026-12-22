# SPDX-License-Identifier: GPL-3.0-only
"""Local CSERGY discovery listener and inverter panel entries."""
import asyncio
from datetime import timedelta
from ipaddress import IPv4Address, IPv4Network
import logging
from pathlib import Path

from homeassistant.components import frontend, network, panel_custom, websocket_api
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import callback
from homeassistant.config_entries import SOURCE_INTEGRATION_DISCOVERY
from homeassistant.const import Platform
from homeassistant.exceptions import ConfigEntryNotReady
from homeassistant.helpers import config_validation as cv, device_registry as dr
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .const import DOMAIN, LISTENER, POLL_SECONDS, panel_title
from .pairing import panel_info
from .control import control
from .extended import details
from .protocol import DISCOVERY_PORT, PORT, Panel, ProtocolError, local_host, panel_id

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
_LOGGER = logging.getLogger(__name__)


MODULE = "/csergy-static/inverter.js"


async def async_setup(hass, config):
    """Serve only the local panel module, never the integration directory."""
    await hass.http.async_register_static_paths([
        StaticPathConfig(f"/csergy-static/{name}", str(Path(__file__).with_name(name)), False)
        for name in ("inverter.js", "inverter.png", "brand.png", "brand-light.png")
    ])
    websocket_api.async_register_command(hass, control)
    hass.data[DOMAIN] = set()
    return True


async def _attach_overview(hass, entry):
    """Keep one sidebar entry while at least one inverter is loaded."""
    active = hass.data[DOMAIN]
    if not active:
        await panel_custom.async_register_panel(
            hass, frontend_url_path=DOMAIN, webcomponent_name="csergy-inverter",
            sidebar_title="CSERGY 逆变器" if hass.config.language.startswith("zh")
            else "CSERGY Inverter",
            sidebar_icon="mdi:solar-power-variant",
            module_url=f"{MODULE}?v=1.5.0",
        )
    active.add(entry.entry_id)

    @callback
    def detach():
        active.discard(entry.entry_id)
        if not active:
            frontend.async_remove_panel(hass, DOMAIN)

    entry.async_on_unload(detach)


class Discovery(asyncio.DatagramProtocol):
    """One receiver per HA installation, independent of the number of panels."""

    def __init__(self, hass, entry, networks):
        self.hass = hass
        self.entry = entry
        self.networks = networks
        self.recent = {}
        self.pending = set()

    def datagram_received(self, data, addr):
        uid = panel_id(data)
        if uid is None or addr[1] != PORT:
            return
        try:
            host = local_host(addr[0])
        except ValueError:
            return
        ip = IPv4Address(host)
        if not any(ip in net and ip not in (net.network_address, net.broadcast_address)
                   for net in self.networks):
            return
        entries = self.hass.config_entries
        existing = entries.async_entry_for_domain_unique_id(DOMAIN, uid)
        if existing and (existing.source == "ignore" or existing.data.get("host") == host):
            return
        if any(flow["context"].get("unique_id") == uid
               for flow in entries.flow.async_progress_by_handler(DOMAIN)):
            return
        now = self.hass.loop.time()
        self.recent = {ip: t for ip, t in self.recent.items() if now - t < 10}
        if host in self.recent or uid in self.pending or len(self.pending) >= 4 or len(self.recent) >= 32:
            return
        self.recent[host] = now
        self.pending.add(uid)
        self.entry.async_create_background_task(
            self.hass, self.verify(host, uid), f"CSERGY verify {host}"
        )

    async def verify(self, host, uid):
        try:
            async with Panel(host) as panel:
                if await panel.identity() != uid:
                    return
            await self.hass.config_entries.flow.async_init(
                DOMAIN, context={"source": SOURCE_INTEGRATION_DISCOVERY},
                data={"host": host, "panel_id": uid},
            )
        except (OSError, ProtocolError) as err:
            _LOGGER.debug("CSERGY discovery verification failed for %s: %s", host, err)
        finally:
            self.pending.discard(uid)


async def async_setup_entry(hass, entry):
    if entry.unique_id == LISTENER:
        adapters = await network.async_get_adapters(hass)
        networks = [
            IPv4Network((item["address"], item["network_prefix"]), strict=False)
            for adapter in adapters if adapter["enabled"] for item in adapter["ipv4"]
        ]
        try:
            transport, _ = await hass.loop.create_datagram_endpoint(
                lambda: Discovery(hass, entry, networks),
                local_addr=("0.0.0.0", DISCOVERY_PORT),
            )
        except OSError as err:
            raise ConfigEntryNotReady(f"UDP {DISCOVERY_PORT}: {err}") from err
        entry.async_on_unload(transport.close)
        entry.runtime_data = transport
        return True

    def sync_identity(uid, sn, model):
        # Preserve entry titles edited in HA and device name_by_user.
        old = entry.data.get("auto_title", panel_title(uid))
        if not model and entry.data.get("serial_number") == sn:
            model = entry.data.get("model")
        title = f"CSERGY {model or 'CS-MB-PANEL'} {sn}"
        if title == old:
            return
        name = title if entry.title == old else entry.title
        hass.config_entries.async_update_entry(entry, title=name, data={
            **entry.data, "model": model or "CS-MB-PANEL", "serial_number": sn,
            "auto_title": title,
        })
        registry = dr.async_get(hass)
        if device := registry.async_get_device(identifiers={(DOMAIN, uid)}):
            registry.async_update_device(device.id, name=name, model=entry.data["model"],
                                         serial_number=sn)

    async def update():
        try:
            async with asyncio.timeout(12):
                async with Panel(entry.data["host"]) as panel:
                    uid = entry.data.get("panel_id")
                    data = await panel.snapshot(uid)
                    if uid:
                        try:
                            extra = await details(panel, uid)
                        except (OSError, ProtocolError):
                            extra = None
                        if extra:
                            extra["paired"] = bool(entry.data.get("password"))
                            if extra["pin_supported"]:
                                extra["paired"] = False
                                try:
                                    sn, model, wait, valid = await panel_info(
                                        panel, uid, entry.data.get("password"))
                                except (OSError, ProtocolError, ValueError):
                                    pass  # Preserve telemetry if metadata was lost.
                                else:
                                    extra["paired"] = valid and extra["enabled"]
                                    extra["lock_seconds"] = wait
                                    if not entry.data.get("password") or valid or not extra["enabled"]:
                                        sync_identity(uid, sn, model)
                            data["extended"] = extra
                    return data
        except (OSError, ProtocolError) as err:
            raise UpdateFailed(f"CSERGY {entry.title}: {err}") from err

    coordinator = DataUpdateCoordinator(
        hass, _LOGGER, name=entry.title, config_entry=entry,
        update_method=update, update_interval=timedelta(seconds=POLL_SECONDS),
    )
    coordinator.control_lock = asyncio.Lock()
    entry.runtime_data = coordinator
    await coordinator.async_config_entry_first_refresh()
    await _attach_overview(hass, entry)
    await hass.config_entries.async_forward_entry_setups(entry, [Platform.SENSOR])
    return True


async def async_unload_entry(hass, entry):
    if entry.unique_id == LISTENER:
        return True
    return await hass.config_entries.async_unload_platforms(entry, [Platform.SENSOR])
