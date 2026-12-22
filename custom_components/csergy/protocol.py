# SPDX-License-Identifier: GPL-3.0-only
"""CSERGY local UDP protocol. No HA dependency, polling or write operations here."""
import asyncio
import ipaddress
import secrets
import socket
import struct

PORT = 502
DISCOVERY_PORT = 39502
MAGIC = b"CSERGY\x01\x00"
IDENTITY = 0x7F00
# key, register, signed, divisor
READINGS = (
    ("mode", 66, False, 1),
    ("grid_voltage", 80, False, 10),
    ("grid_frequency", 82, False, 100),
    ("grid_power", 83, True, 1),
    ("output_voltage", 88, False, 10),
    ("load_power", 91, True, 1),
    ("battery_voltage", 128, False, 10),
    ("battery_current", 129, True, 10),
    ("battery_soc", 132, False, 10),
    ("pv_power", 160, False, 1),
    ("battery_power", 0x85, True, 1),
)


# Register, words, raw units per kWh. Read each high/low pair atomically.
ENERGY = {
    "pv_energy": (0x009D, 1, 10),
    "grid_import_energy": (0x01C5, 2, 100),
    "grid_export_energy": (0x01BD, 2, 100),
    "load_energy": (0x0227, 2, 100),
    "battery_charge_energy": (0x04A6, 1, 1),
    "battery_discharge_energy": (0x04AA, 1, 1),
}


def panel_id(data):
    if len(data) == 16 and data.startswith(MAGIC):
        return data[8:].hex()
    return None


def local_host(value):
    ip = ipaddress.IPv4Address(value.strip())
    if not ip.is_private or ip.is_loopback or ip.is_unspecified or ip.is_reserved or ip.is_multicast:
        raise ValueError("expected local IPv4 address")
    return str(ip)


class ProtocolError(Exception):
    """Malformed response or identity mismatch."""


class ModbusError(ProtocolError):
    def __init__(self, code):
        super().__init__(f"Modbus exception {code}")
        self.code = code


class Panel:
    def __init__(self, host):
        self.host = host

    async def __aenter__(self):
        self.sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            self.sock.setblocking(False)
            # Connected UDP accepts replies only from the queried address and port.
            await asyncio.get_running_loop().sock_connect(self.sock, (self.host, PORT))
        except BaseException:
            self.sock.close()
            raise
        return self

    async def __aexit__(self, *_):
        self.sock.close()

    async def read(self, address, count=1):
        loop = asyncio.get_running_loop()
        txn = secrets.randbits(16)
        req = struct.pack(">HHHBBHH", txn, 0, 6, 1, 3, address, count)
        async with asyncio.timeout(2.5):
            await loop.sock_sendall(self.sock, req)
            while True:
                packet = await loop.sock_recv(self.sock, 256)
                if len(packet) >= 9 and packet[:2] == req[:2]:
                    break
        _, proto, length, unit, function, size = struct.unpack_from(">HHHBBB", packet)
        if proto or length != len(packet) - 6 or unit != 1:
            raise ProtocolError("Invalid MBAP")
        if function == 0x83 and len(packet) == 9:
            raise ModbusError(size)
        if function != 3 or size != count * 2 or len(packet) != 9 + size:
            raise ProtocolError("Invalid FC03 reply")
        return packet[9:]

    async def identity(self, *, legacy=False):
        try:
            value = panel_id(await self.read(IDENTITY, 8))
        except ModbusError as err:
            if not legacy or err.code != 2:
                raise
            # 0.6.75–78 have no identity register. Require a plausible state.
            if int.from_bytes(await self.read(66), "big") > 10:
                raise ProtocolError("Invalid inverter state") from err
            return None
        if value is None:
            raise ProtocolError("No CSERGY signature")
        return value

    async def snapshot(self, expected_id):
        if expected_id and await self.identity() != expected_id:
            raise ProtocolError("Panel identity changed")
        values = {}
        for key, address, signed, divisor in READINGS:
            try:
                data = await self.read(address)
            except TimeoutError:
                if key != "battery_power":
                    raise
                # Older panels may ignore this optional register.
                values[key] = None
                continue
            except ModbusError as err:
                if err.code not in (2, 11):
                    raise
                # A missing or stale field must not turn into zero.
                values[key] = None
                continue
            value = int.from_bytes(data, "big", signed=signed)
            values[key] = value if divisor == 1 else value / divisor
        # Some models return an unsigned magnitude even while charging.
        # As on the panel, use the current for direction. Without a model
        # and a coherent timestamp, do not guess the sign at zero current.
        watts = values["battery_power"]
        amps = values["battery_current"]
        if watts is not None:
            if amps is None or (not amps and watts):
                values["battery_power"] = None
            else:
                values["battery_power"] = -abs(watts) if amps < 0 else abs(watts)
        # Older panels reject 009D. A missing field must not affect live power
        # or introduce zeros into long-term statistics. Bound extra UDP time.
        try:
            async with asyncio.timeout(2.5):
                for key, (address, count, divisor) in ENERGY.items():
                    try:
                        data = await self.read(address, count)
                    except ModbusError as err:
                        if err.code == 2 and key == "pv_energy":
                            break
                        continue
                    values[key] = int.from_bytes(data, "big") / divisor
        except (TimeoutError, ProtocolError):
            pass
        return values
