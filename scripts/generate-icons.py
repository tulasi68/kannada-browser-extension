#!/usr/bin/env python3
"""Generate Tirulu extension icons (16/32/48/128). Requires Pillow."""
from pathlib import Path
try:
    from PIL import Image, ImageDraw
except ImportError:
    raise SystemExit("Install Pillow: pip install pillow")

out = Path(__file__).resolve().parents[1] / "icons"
out.mkdir(exist_ok=True)

def make_icon(size: int, path: Path) -> None:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    m = max(1, size // 20)
    rad = max(3, size // 5)
    d.rounded_rectangle([m, m, size - 1 - m, size - 1 - m], radius=rad, fill=(23, 78, 166, 255))
    m2 = m + max(1, size // 16)
    d.rounded_rectangle([m2, m2, size - 1 - m2, size - 1 - m2], radius=max(2, rad - 2), fill=(31, 98, 196, 255))
    cx, cy = size / 2, size / 2
    w, h = size * 0.28, size * 0.32
    d.polygon([(cx - w, cy - h), (cx - 1, cy - h * 0.85), (cx - 1, cy + h * 0.9), (cx - w, cy + h)], fill=(255, 255, 255, 255))
    d.polygon([(cx + 1, cy - h * 0.85), (cx + w, cy - h), (cx + w, cy + h), (cx + 1, cy + h * 0.9)], fill=(232, 240, 254, 255))
    stroke = max(1, size // 32)
    d.line([(cx, cy - h * 0.85), (cx, cy + h * 0.9)], fill=(23, 78, 166, 255), width=stroke)
    uy = cy + h * 0.55
    d.rounded_rectangle([cx - w * 0.7, uy, cx + w * 0.7, uy + max(2, size // 18)], radius=1, fill=(255, 193, 7, 255))
    img.save(path, "PNG")
    print(f"wrote {path} ({path.stat().st_size} bytes)")

for s in (16, 32, 48, 128):
    make_icon(s, out / f"icon{s}.png")
print("Done. Icons are in", out)
