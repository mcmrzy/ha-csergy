# SPDX-License-Identifier: GPL-3.0-only
"""Version 2 panel data. Settings, commands and receipts are authenticated."""
import asyncio
import hmac
import secrets
import struct

from .protocol import ProtocolError


async def exchange(panel, function, payload, reply, timeout=1.5):
    loop = asyncio.get_running_loop()
    txn = secrets.token_bytes(2)
    frame = txn + struct.pack(">HHBB", 0, len(payload) + 2, 1, function) + payload
    async with asyncio.timeout(timeout):
        await loop.sock_sendall(panel.sock, frame)
        while True:
            packet = await loop.sock_recv(panel.sock, 512)
            if packet[:2] != txn:
                continue
            if len(packet) < 8 or packet[2:7] != struct.pack(">HHB", 0, len(packet) - 6, 1):
                raise ProtocolError("Invalid response")
            if function == 0x41 and packet[7:] == b"\xc1\x01":
                return None  # Older firmware only supports Modbus reads.
            if packet[7] != reply:
                raise ProtocolError("Unexpected reply")
            return packet[8:]


async def details(panel, identity):
    uid = bytes.fromhex(identity)
    packet = await exchange(panel, 0x41, uid, 0x41)
    if packet is None:
        return None
    if len(packet) != 112 or packet[:8] != uid:
        raise ProtocolError("Invalid inverter snapshot")
    w = struct.unpack("<52H", packet[8:])
    if w[0] != 0xC502 or w[1] > 3:
        raise ProtocolError("Unknown inverter layout")
    flags = w[2]
    result = {
        "protocol": ("BBJ", "CSERGY", "JBD A14", "Pylon")[w[1]],
        "online": bool(flags & 1),
        "enabled": bool(flags & 256),
        "pin_supported": bool(flags & 2048),
        "settings": bool(flags & 1024),
        "is_3ku": bool(flags & 512),
        "priority": {2: 0, 4: 1, 3: 2}.get(w[15]),
        "charge": None if w[16] == 65535 else w[16],
        "power": w[17] if w[17] in (0, 1) else None,
        "allowed": w[18] | (w[19] << 16),
    }
    if flags & 1:
        mv, current = struct.unpack_from("<Ii", packet, 18)
        result.update(
            voltage=mv / 1000, current=current / 100, soc=w[3] / 10, soh=w[4] / 10,
            warnings=w[9] if flags & 2 else None,
            protection=w[10] if flags & 2 else None,
            cycles=w[11] if w[11] != 65535 else None,
            limit=w[12] / 10 if flags & 4 else None,
            high=round((w[13]-2731)/10, 1) if 1800 < w[13] < 4200 else None,
            low=round((w[14]-2731)/10, 1) if 1800 < w[14] < 4200 else None,
            cells=[v if 0 < v <= 8191 else None for v in w[20:]] if flags & 8 else [],
        )
    return result


def tag(key, function, payload):
    return hmac.digest(key, bytes([function]) + payload, "sha256")[:16]


async def challenge(panel, identity, key):
    request = bytes.fromhex(identity) + secrets.token_bytes(8)
    response = await exchange(panel, 0x42, request, 0x42)
    if (len(key) != 16 or len(response) != 44 or response[:16] != request
            or not hmac.compare_digest(response[-16:], tag(key, 0x42, response[:-16]))):
        raise ProtocolError("Panel authentication failed")
    return response[16:28]


async def execute(panel, identity, key, action):
    if type(action) is not int or not 0 <= action <= 21:
        raise ProtocolError("Unsupported action")
    try:
        fresh = await details(panel, identity)
        if not fresh or not fresh["enabled"] or not fresh["allowed"] & (1 << action):
            return "rejected"
        nonce = await challenge(panel, identity, key)
    except (OSError, ProtocolError):
        return "rejected"
    body = bytes.fromhex(identity) + nonce + bytes([action, 0])
    return await _submit(panel, key, body)


# Indexed wire order from panel_catalog.c. Reject incompatible catalog revisions.
ADDRESSES = (
    0x4100, 0x4101, 0x4102, 0x4103, 0x4104, 0x4105, 0x4106, 0x4107, 0x4108,
    0x4109, 0x410a, 0x410b, 0x410c, 0x410d, 0x4110, 0x4111, 0x4112, 0x4113,
    0x4114, 0x4115, 0x4116, 0x4117, 0x4118, 0x4119, 0x411a, 0x411b, 0x411c,
    0x411d, 0x411e, 0x411f, 0x4120, 0x4121, 0x4122, 0x4123, 0x4125, 0x4127,
    0x4128, 0x4129, 0x412a, 0x412b, 0x412c, 0x412d, 0x4130, 0x4131, 0x4132,
    0x414b, 0x410e, 0x410f, 0x4124, 0x4142, 0x4153, 0x4166, 0x418d, 0x41a6,
)


async def read_setting(panel, identity, key, index):
    if type(index) is not int or not 0 <= index < len(ADDRESSES):
        raise ProtocolError("Unknown setting")
    for attempt in range(2):
        request = bytes.fromhex(identity) + secrets.token_bytes(8) + bytes([index])
        data = await exchange(panel, 0x40, request + tag(key, 0x40, request), 0x46)
        if (len(data) != 157 or data[:17] != request or
                not hmac.compare_digest(data[-16:], tag(key, 0x46, data[:-16]))):
            raise ProtocolError("Invalid setting response")
        context, address, raw, profile, access, observed = struct.unpack_from("<IHHBBB", data, 17)
        if address != ADDRESSES[index] or observed > 1 or access > 13:
            raise ProtocolError("Incompatible setting")
        if raw != 65535 or address == 0x4123 or attempt or access in (1, 9):
            break
        # Allow the panel's one-shot UART read to populate the cache.
        await asyncio.sleep(0.65)
    bitmap = int.from_bytes(data[28:-16], "little")
    options = [i if i <= 900 else (0xfff1, 0xfff2, 0x8001)[i-901]
               for i in range(904) if not access and bitmap & (1 << i)]
    if address in (0x4105, 0x4106, 0x4123):
        fresh = await details(panel, identity)
        allowed = fresh["allowed"] if fresh and fresh["enabled"] else 0
        if address == 0x4123:
            options = [v for v in options if v == 0 or allowed & (1 << (v-1))]
        elif address == 0x4106:
            options = [v for v in options if allowed & (1 << (v+5))]
        else:
            options = [v for v in options if allowed >> 5 and v <= (fresh.get("limit") or 0)]
    return dict(index=index, context=context, address=address, profile=profile, access=access,
                observed=bool(observed), value=None if raw == 65535 else raw, options=options)


async def execute_setting(panel, identity, key, msg):
    try:
        item = await read_setting(panel, identity, key, msg["index"])
        value = msg["value"]
        original = 65535 if item["value"] is None else item["value"]
        if (item["context"] != msg["context"] or item["address"] != msg["address"] or
                original != msg["original"] or item["access"] or value not in item["options"]):
            return "changed"
        nonce = await challenge(panel, identity, key)
    except (OSError, ProtocolError):
        return "rejected"
    body = bytes.fromhex(identity) + nonce + struct.pack(
        "<BBHI", 128 + item["index"], 0, value, item["context"])
    return await _submit(panel, key, body)


async def _submit(panel, key, body):
    # There is exactly one submit. A lost reply triggers only signed status reads.
    function = 0x43
    async with asyncio.timeout(19):
        while True:
            try:
                response = await exchange(panel, function, body + tag(key, function, body), 0x45)
            except TimeoutError:
                response = None
            function = 0x44
            if response is not None:
                if (len(response) != len(body) + 16 or response[:21] != body[:21] or
                        response[22:-16] != body[22:] or
                        not hmac.compare_digest(response[-16:], tag(key, 0x45, response[:-16]))):
                    raise ProtocolError("Unverified receipt")
                state = response[21]
                if state != 1:
                    return {5: "confirmed", 7: "rejected", 8: "accepted",
                            4: "mismatch"}.get(state, "uncertain")
            await asyncio.sleep(0.5)
