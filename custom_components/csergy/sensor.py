# SPDX-License-Identifier: GPL-3.0-only
"""One read-only sensor group for each inverter panel."""
from homeassistant.components.sensor import SensorDeviceClass, SensorEntity, SensorStateClass
from homeassistant.const import UnitOfEnergy
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN
from .protocol import ENERGY, READINGS

UNITS = {
    "voltage": (SensorDeviceClass.VOLTAGE, "V"),
    "power": (SensorDeviceClass.POWER, "W"),
    "frequency": (SensorDeviceClass.FREQUENCY, "Hz"),
    "current": (SensorDeviceClass.CURRENT, "A"),
    "soc": (SensorDeviceClass.BATTERY, "%"),
}


async def async_setup_entry(hass, entry, async_add_entities):
    keys = [key for key, *_ in READINGS]
    async_add_entities(Reading(entry, key) for key in (*keys, *ENERGY))


class Reading(CoordinatorEntity, SensorEntity):
    _attr_has_entity_name = True
    # Retain history and automations without automatic overview tiles.
    _attr_entity_registry_visible_default = False

    def __init__(self, entry, key):
        super().__init__(entry.runtime_data)
        identity = entry.unique_id or entry.entry_id
        self._key = key
        self._attr_unique_id = f"{identity}_{key}"
        self._attr_translation_key = key
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, identity)}, manufacturer="CSERGY",
            name=entry.title, model=entry.data.get("model", "CS-MB-PANEL"),
            serial_number=entry.data.get("serial_number"),
            configuration_url=f"homeassistant://csergy/{entry.entry_id}",
        )
        if key == "mode":
            self._attr_icon = "mdi:state-machine"
        elif key in ENERGY:
            self._attr_device_class = SensorDeviceClass.ENERGY
            self._attr_native_unit_of_measurement = UnitOfEnergy.KILO_WATT_HOUR
            self._attr_state_class = SensorStateClass.TOTAL_INCREASING
        else:
            self._attr_device_class, self._attr_native_unit_of_measurement = UNITS[key.split("_")[-1]]
            self._attr_state_class = SensorStateClass.MEASUREMENT

    @property
    def extra_state_attributes(self):
        if self._key == "mode" and self.coordinator.last_update_success:
            return {"csergy": self.coordinator.data.get("extended")}
        return None

    @property
    def available(self):
        return super().available and (self.native_value is not None or
            (self._key == "mode" and self.coordinator.data.get("extended") is not None))

    @property
    def native_value(self):
        return self.coordinator.data.get(self._key)
