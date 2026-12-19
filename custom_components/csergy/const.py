# SPDX-License-Identifier: GPL-3.0-only
"""Shared integration constants."""
DOMAIN = "csergy"
LISTENER = "local_discovery"
POLL_SECONDS = 30


def panel_title(uid):
    return f"CSERGY {uid[-6:].upper()}"
