# SPDX-License-Identifier: GPL-3.0-only
"""Device PIN enrolment using the ESP-IDF SRP-6a client."""
import asyncio
import hmac
import re
import secrets

from ._esp_srp import Srp6a
from .extended import challenge, exchange, tag
from .protocol import ProtocolError


class PairError(ProtocolError):
    def __init__(self, status):
        self.status = status
        super().__init__(status)


async def panel_info(panel, uid, saved_key=None):
    request = bytes.fromhex(uid) + secrets.token_bytes(8)
    data = await exchange(panel, 0x47, request, 0x47)
    if len(data) not in (66, 82) or data[:16] != request:
        raise ProtocolError("Invalid device information")
    sn, model = data[16:32], data[32:64].rstrip(b"\0")
    if not re.fullmatch(rb"[A-Z0-9]{16}", sn) or not re.fullmatch(rb"[A-Za-z0-9._+-]{0,31}", model):
        raise ProtocolError("Invalid model or serial number")
    valid = bool(saved_key and len(data) == 82 and hmac.compare_digest(
        data[66:], tag(bytes.fromhex(saved_key), 0x47, data[:66])))
    return sn.decode(), model.decode(), int.from_bytes(data[64:66], "big"), valid


async def pair_pin(panel, uid, pin):
    if not isinstance(pin, str) or not re.fullmatch(r"[0-9]{6}", pin):
        raise PairError("pin_format")
    prefix = bytes.fromhex(uid) + secrets.token_bytes(8)

    async def step(fn, value):
        data = await exchange(panel, fn, prefix + value, fn, timeout=5)
        if len(data) < 17 or data[:16] != prefix:
            raise ProtocolError("Unexpected pairing response")
        if data[16]:
            raise PairError({1: "pin_wrong", 2: "pin_locked", 3: "pair_busy"}.get(
                data[16], "pair_failed"))
        return data[17:]

    client = await asyncio.to_thread(Srp6a, "CSERGY-HA:" + uid, pin)
    salt_b = await step(0x48, client.start_authentication()[1])
    if not 17 <= len(salt_b) <= 400 or not salt_b[0] or not salt_b[16]:
        raise ProtocolError("Invalid pairing challenge")
    proof = await asyncio.to_thread(client.process_challenge, salt_b[:16], salt_b[16:])
    if not proof:
        raise ProtocolError("Invalid server key")
    try:
        client.verify_session(await step(0x49, proof))
    except TimeoutError:
        # A lost final datagram may follow a successful commit. The signed
        # challenge proves possession of this exact session key without retry.
        if not client.K:
            raise
        await challenge(panel, uid, client.K[:16])
        return client.K[:16]
    if not client.authenticated():
        raise ProtocolError("Device proof failed")
    return client.get_session_key()[:16]
