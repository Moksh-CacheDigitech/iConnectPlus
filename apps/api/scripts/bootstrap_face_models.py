#!/usr/bin/env python3
"""Download OpenCV YuNet + SFace ONNX weights into apps/api/var/face-models.

Usage (from apps/api):
  python scripts/bootstrap_face_models.py
"""

from __future__ import annotations

import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MODEL_ROOT = ROOT / "var" / "face-models"

# Official OpenCV Zoo models (YuNet face detect + SFace recognition).
MODELS = {
    "face_detection_yunet_2023mar.onnx": (
        "https://github.com/opencv/opencv_zoo/raw/main/models/"
        "face_detection_yunet/face_detection_yunet_2023mar.onnx"
    ),
    "face_recognition_sface_2021dec.onnx": (
        "https://github.com/opencv/opencv_zoo/raw/main/models/"
        "face_recognition_sface/face_recognition_sface_2021dec.onnx"
    ),
}


def main() -> int:
    MODEL_ROOT.mkdir(parents=True, exist_ok=True)
    for name, url in MODELS.items():
        dest = MODEL_ROOT / name
        if dest.is_file() and dest.stat().st_size > 10_000:
            print(f"OK {name}")
            continue
        print(f"Downloading {name} …")
        try:
            urllib.request.urlretrieve(url, dest)
        except Exception as exc:  # noqa: BLE001
            print(f"Failed to download {name}: {exc}", file=sys.stderr)
            return 1
        print(f"Saved {dest}")
    print("Face models ready.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
