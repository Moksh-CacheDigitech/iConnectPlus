"""Resize iOS ASC screenshots into Google Play phone sizes."""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "ios-asc-upload"
OUT = ROOT / "play" / "phone-1080x1920"
OUT.mkdir(parents=True, exist_ok=True)

# Google Play phone: 16:9..9:16, each side 320–3840. 1080×1920 is the common listing size.
TARGET = (1080, 1920)

SHOTS = [
    "01-login-1206x2622.png",
    "02-feed-1206x2622.png",
    "03-attendance-1206x2622.png",
    "04-task-1206x2622.png",
    "05-hub-1206x2622.png",
    "06-profile-1206x2622.png",
]


def cover_resize(src: Path, dest: Path, size: tuple[int, int]) -> None:
    im = Image.open(src).convert("RGB")
    tw, th = size
    sw, sh = im.size
    scale = max(tw / sw, th / sh)
    nw, nh = int(sw * scale + 0.5), int(sh * scale + 0.5)
    im = im.resize((nw, nh), Image.Resampling.LANCZOS)
    left = (nw - tw) // 2
    top = (nh - th) // 2
    im = im.crop((left, top, left + tw, top + th))
    im.save(dest, "PNG", optimize=True)
    print(f"{dest.name}: {im.size}")


for name in SHOTS:
    src = SRC / name
    if not src.exists():
        raise SystemExit(f"Missing source: {src}")
    dest_name = name.replace("-1206x2622", "-1080x1920")
    cover_resize(src, OUT / dest_name, TARGET)

print("DONE", OUT)
