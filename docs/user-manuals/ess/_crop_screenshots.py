"""Crop black right gutter left by phone-viewport browser captures."""
from __future__ import annotations

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent / "assets" / "screenshots"


def crop_width(img: Image.Image) -> int:
    rgb = img.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    # Find first column (after a bit of content) that is almost entirely near-black.
    for x in range(40, w):
        black = 0
        step = max(1, h // 120)
        samples = 0
        for y in range(0, h, step):
            r, g, b = px[x, y]
            samples += 1
            if r < 18 and g < 18 and b < 18:
                black += 1
        if samples and black / samples > 0.95:
            return max(x - 1, 1)
    return w


def main() -> None:
    for path in sorted(ROOT.glob("*.png")):
        img = Image.open(path).convert("RGBA")
        cw = crop_width(img)
        cropped = img.crop((0, 0, cw, img.height))
        cropped.save(path)
        print(f"{path.name}: {img.size} -> {cropped.size}")


if __name__ == "__main__":
    main()
