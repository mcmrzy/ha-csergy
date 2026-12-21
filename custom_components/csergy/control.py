# SPDX-License-Identifier: GPL-3.0-only
"""Admin-only, device-bound commands from the local HA frontend."""
import asyncio

try:
    import probatio as vol
except ImportError:
    import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.config_entries import ConfigEntryState
from homeassistant.helpers import entity_registry as er

from .const import DOMAIN
from .extended import ADDRESSES, execute, execute_setting, read_setting
from .protocol import Panel, ProtocolError
from .pairing import PairError, pair_pin


@websocket_api.websocket_command({
    "type": "csergy/control",
    vol.Required("entity_id"): str,
    vol.Required("device_id"): str,
    vol.Required("action"): int,
    vol.Optional("pin"): str,
    vol.Optional("index"): int,
    vol.Optional("value"): int,
    vol.Optional("original"): int,
    vol.Optional("address"): int,
    vol.Optional("context"): int,
})
@websocket_api.require_admin
@websocket_api.async_response
async def control(hass, connection, msg):
    record = er.async_get(hass).async_get(msg["entity_id"])
    if (not record or record.platform != DOMAIN or record.translation_key != "mode"
            or record.device_id != msg["device_id"] or not record.config_entry_id):
        connection.send_error(msg["id"], "invalid_device", "Device not available")
        return
    entry = hass.config_entries.async_get_entry(record.config_entry_id)
    if (not entry or entry.domain != DOMAIN or entry.state != ConfigEntryState.LOADED
            or not (uid := entry.data.get("panel_id")) or uid != entry.unique_id):
        connection.send_error(msg["id"], "invalid_device", "Panel identity required")
        return
    coordinator = entry.runtime_data
    action = msg["action"]
    if (type(action) is not int or not -2 <= action <= 22 or
            (action != -1 and not entry.data.get("password")) or
            (action in (-2, 22) and (type(msg.get("index")) is not int or
                                     not 0 <= msg["index"] < len(ADDRESSES))) or
            (action == 22 and any(type(msg.get(k)) is not int
                                  for k in ("address", "value", "original", "context")))):
        connection.send_result(msg["id"], {"status": "rejected"})
        return
    if coordinator.control_lock.locked():
        connection.send_error(msg["id"], "busy", "Command in progress")
        return
    async with coordinator.control_lock:
        result = "uncertain"
        try:
            async with Panel(entry.data["host"]) as panel:
                if action == -1:
                    if not (coordinator.data.get("extended") or {}).get("pin_supported"):
                        raise PairError("upgrade_required")
                    key = await pair_pin(panel, uid, msg.get("pin"))
                else:
                    key = bytes.fromhex(entry.data["password"])
                    if len(key) != 16:
                        raise ValueError
                if action == -2:
                    item = await read_setting(panel, uid, key, msg["index"])
                    connection.send_result(msg["id"], {"status": "ok", "setting": item})
                    return
                if action == 22:
                    result = await execute_setting(panel, uid, key, msg)
                elif action == -1:
                    hass.config_entries.async_update_entry(entry, data={**entry.data, "password": key.hex()})
                    result = "paired"
                else:
                    result = await execute(panel, uid, key, action)
        except PairError as err:
            result = err.status
        except (OSError, ValueError, ProtocolError, TimeoutError):
            if action == -2:
                connection.send_result(msg["id"], {"status": "read_failed"})
                return
            if action == -1:
                result = "pair_failed"
        if entry.state == ConfigEntryState.LOADED and entry.runtime_data is coordinator:
            await coordinator.async_refresh()
        connection.send_result(msg["id"], {"status": result})
