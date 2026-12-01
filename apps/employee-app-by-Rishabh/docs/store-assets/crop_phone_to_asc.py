"""Crop Expo web phone-frame screenshots to ASC 1206x2622 portrait."""

from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

OUT_W, OUT_H = 1206, 2622


def crop_phone_screen(im: Image.Image) -> Image.Image:
    """Find the largest near-phone portrait panel (the device chrome or screen)."""
    rgb = im.convert("RGB")
    w, h = rgb.size
    px = rgb.load()

    # Prefer the dark device bezel rectangle if present; else inner white screen.
    best = None
    best_area = 0
    step = max(2, w // 400)
    for y0 in range(0, h // 4, step):
        for x0 in range(0, w // 3, step):
            r, g, b = px[x0, y0]
            # dark bezel or light screen start
            if not (r < 40 and g < 40 and b < 40) and not (r > 230 and g > 230 and b > 230):
                continue
            # grow rectangle
            x1, y1 = x0, y0
            while x1 + step < w and (
                (px[x1, y0][0] < 50 and px[x1, y0][1] < 50 and px[x1, y0][2] < 50)
                or (px[x1, y0][0] > 200 and px[x1, y0][1] > 200 and px[x1, y0][2] > 200)
            ):
                x1 += step
            while y1 + step < h and (
                (px[x0, y1][0] < 50 and px[x0, y1][1] < 50 and px[x0, y1][2] < 50)
                or (px[x0, y1][0] > 200 and px[x0, y1][1] > 200 and px[x0, y1][2] > 200)
            ):
                y1 += step
            bw, bh = x1 - x0, y1 - y0
            if bh < h * 0.55 or bw < w * 0.18:
                continue
            aspect = bh / max(bw, 1)
            if aspect < 1.7 or aspect > 2.5:
                continue
            area = bw * bh
            if area > best_area:
                best_area = area
                best = (x0, y0, x1, y1)

    if best is None:
        # Fallback: center crop to 9:19.5-ish
        target_aspect = OUT_H / OUT_W
        if h / w > target_aspect:
            nh = int(w * target_aspect)
            top = (h - nh) // 2
            return rgb.crop((0, top, w, top + nh))
        nw = int(h / target_aspect)
        left = (w - nw) // 2
        return rgb.crop((left, 0, left + nw, h))

    return rgb.crop(best)


def to_asc(src: Path, dest: Path) -> None:
    im = Image.open(src)
    phone = crop_phone_screen(im)
    # Cover-fit into ASC size
    tw, th = OUT_W, OUT_H
    sw, sh = phone.size
    scale = max(tw / sw, th / sh)
    nw, nh = int(sw * scale + 0.5), int(sh * scale + 0.5)
    phone = phone.resize((nw, nh), Image.Resampling.LANCZOS)
    left = (nw - tw) // 2
    top = (nh - th) // 2
    out = phone.crop((left, top, left + tw, top + th))
    dest.parent.mkdir(parents=True, exist_ok=True)
    out.save(dest, "PNG", optimize=True)
    print(f"{dest.name}: {out.size[0]}x{out.size[1]} (from {src.name} {im.size})")


def main() -> None:
    raw_dir = Path(sys.argv[1])
    out_dir = Path(sys.argv[2])
    mapping = [
        ("raw-01-login.png", "01-login-1206x2622.png"),
        ("raw-02-feed.png", "02-feed-1206x2622.png"),
        ("raw-03-attendance.png", "03-attendance-1206x2622.png"),
        ("raw-04-task.png", "04-task-1206x2622.png"),
        ("raw-05-hub.png", "05-hub-1206x2622.png"),
        ("raw-06-profile.png", "06-profile-1206x2622.png"),
    ]
    for src_name, dest_name in mapping:
        src = raw_dir / src_name
        if not src.exists():
            print(f"SKIP missing {src}")
            continue
        to_asc(src, out_dir / dest_name)


if __name__ == "__main__":
    main()
