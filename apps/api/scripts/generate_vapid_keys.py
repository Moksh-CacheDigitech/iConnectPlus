#!/usr/bin/env python3
"""Generate a VAPID keypair for Web Push (PWA notifications).

Usage (from apps/api):
  python scripts/generate_vapid_keys.py

Paste the printed values into Coolify / .env for API + celery-worker.
"""

from __future__ import annotations

import base64

from cryptography.hazmat.primitives.asymmetric import ec


def _b64url(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def main() -> None:
    private_key = ec.generate_private_key(ec.SECP256R1())
    priv_bytes = private_key.private_numbers().private_value.to_bytes(32, "big")
    pub = private_key.public_key().public_numbers()
    pub_raw = b"\x04" + pub.x.to_bytes(32, "big") + pub.y.to_bytes(32, "big")

    print("# Add to API + celery-worker environment:")
    print(f"VAPID_PUBLIC_KEY={_b64url(pub_raw)}")
    print(f"VAPID_PRIVATE_KEY={_b64url(priv_bytes)}")
    print("VAPID_SUBJECT=mailto:ops@iconnectplus.in")


if __name__ == "__main__":
    main()
