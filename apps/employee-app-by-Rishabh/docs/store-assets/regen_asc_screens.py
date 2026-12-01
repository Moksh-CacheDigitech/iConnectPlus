"""Crop Expo web phone-frame shots → ASC Dynamic Island portrait sizes (no gray pad)."""

from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

SIZES = {
    "1206x2622": (1206, 2622),  # 6.1" medium Dynamic Island
    "1179x2556": (1179, 2556),
    "1290x2796": (1290, 2796),  # 6.7" (most common ASC rejection fix)
    "1320x2868": (1320, 2868),
}


def phone_screen(im: Image.Image) -> Image.Image:
    """Find black device chrome bbox, then inset to the LCD content."""
    rgb = im.convert("RGB")
    w, h = rgb.size
    px = rgb.load()

    minx, miny = w, h
    maxx, maxy = 0, 0
    found = False
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            if r < 40 and g < 40 and b < 40:
                found = True
                if x < minx:
                    minx = x
                if y < miny:
                    miny = y
                if x > maxx:
                    maxx = x
                if y > maxy:
                    maxy = y

    if not found:
        return rgb

    bw, bh = maxx - minx, maxy - miny
    # Drop bezel → keep only screen content
    inset_x = max(4, int(bw * 0.04))
    inset_y_top = max(4, int(bh * 0.012))
    inset_y_bot = max(4, int(bh * 0.018))
    l = minx + inset_x
    t = miny + inset_y_top
    r = maxx - inset_x
    b = maxy - inset_y_bot
    if r - l < 50 or b - t < 100:
        return rgb.crop((minx, miny, maxx + 1, maxy + 1))
    return rgb.crop((l, t, r + 1, b + 1))


def to_size(im: Image.Image, tw: int, th: int) -> Image.Image:
    sw, sh = im.size
    scale = max(tw / sw, th / sh)
    nw, nh = max(tw, int(sw * scale + 0.5)), max(th, int(sh * scale + 0.5))
    scaled = im.resize((nw, nh), Image.Resampling.LANCZOS)
    left = (nw - tw) // 2
    top = (nh - th) // 2
    out = scaled.crop((left, top, left + tw, top + th))
    # Flatten any residual non-opaque edges to white (ASC prefers opaque RGB)
    canvas = Image.new("RGB", (tw, th), (255, 255, 255))
    canvas.paste(out, (0, 0))
    return canvas


def process(src: Path, out_dir: Path, stem: str) -> None:
    im = Image.open(src)
    screen = phone_screen(im)
    out_dir.mkdir(parents=True, exist_ok=True)
    for label, (tw, th) in SIZES.items():
        out = to_size(screen, tw, th)
        dest = out_dir / f"{stem}-{label}.png"
        out.save(dest, "PNG", optimize=True)
        print(f"{dest.name}: {out.size[0]}x{out.size[1]} (screen {screen.size})")


def main() -> None:
    raw_dir = Path(sys.argv[1])
    out_dir = Path(sys.argv[2])
    mapping = [
        ("raw-01-login.png", "01-login"),
        ("raw-02-feed.png", "02-feed"),
        ("raw-03-attendance.png", "03-attendance"),
        ("raw-04-task.png", "04-task"),
        ("raw-05-hub.png", "05-hub"),
        ("raw-06-profile.png", "06-profile"),
    ]
    for src_name, stem in mapping:
        src = raw_dir / src_name
        if not src.exists():
            print(f"SKIP {src_name}")
            continue
        process(src, out_dir, stem)


if __name__ == "__main__":
    main()
