# SPDX-License-Identifier: GPL-3.0-only
"""One-time listener setup, verified discoveries, and manual IP fallback."""
try:
    import probatio as vol
except ImportError:  # Home Assistant versions before the schema migration.
    import voluptuous as vol

from homeassistant import config_entries

from .const import DOMAIN, LISTENER, panel_title
from .protocol import Panel, ProtocolError, local_host


class CSERGYConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input=None):
        if self.hass.config_entries.async_entry_for_domain_unique_id(DOMAIN, LISTENER):
            return await self.async_step_manual()
        if user_input is None:
            return self.async_show_form(step_id="user", data_schema=vol.Schema({}))
        await self.async_set_unique_id(LISTENER)
        self._abort_if_unique_id_configured()
        return self.async_create_entry(title="CSERGY · LAN", data={})

    async def async_step_manual(self, user_input=None):
        errors = {}
        if user_input is not None:
            try:
                host = local_host(user_input["host"])
                async with Panel(host) as panel:
                    uid = await panel.identity(legacy=True)
            except ValueError:
                errors["host"] = "invalid_host"
            except (OSError, ProtocolError):
                errors["base"] = "cannot_connect"
            else:
                if uid:
                    await self.async_set_unique_id(uid)
                    self._abort_if_unique_id_configured(updates={"host": host})
                self._async_abort_entries_match({"host": host})
                return self.async_create_entry(
                    title=panel_title(uid) if uid else f"CSERGY {host}",
                    data={"host": host, "panel_id": uid},
                )
        return self.async_show_form(
            step_id="manual", data_schema=vol.Schema({vol.Required("host"): str}), errors=errors
        )

    async def async_step_integration_discovery(self, discovery_info):
        self._host = discovery_info["host"]
        self._uid = discovery_info["panel_id"]
        await self.async_set_unique_id(self._uid)
        self._abort_if_unique_id_configured(updates={"host": self._host})
        self._async_abort_entries_match({"host": self._host, "panel_id": None})
        self.context["title_placeholders"] = {"name": panel_title(self._uid)}
        return await self.async_step_confirm()

    async def async_step_confirm(self, user_input=None):
        errors = {}
        if user_input is not None:
            try:
                async with Panel(self._host) as panel:
                    if await panel.identity() != self._uid:
                        return self.async_abort(reason="identity_changed")
            except (OSError, ProtocolError):
                errors["base"] = "cannot_connect"
            else:
                self._abort_if_unique_id_configured()
                return self.async_create_entry(
                    title=panel_title(self._uid),
                    data={"host": self._host, "panel_id": self._uid},
                )
        return self.async_show_form(
            step_id="confirm", data_schema=vol.Schema({}), errors=errors,
            description_placeholders={"name": panel_title(self._uid), "host": self._host},
        )
