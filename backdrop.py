"""Rasterize assets/bg/topo.svg into the WebP backdrops the site uses.

Browsers re-rasterize an SVG background (and its blur, for the cards) on every
page load at full viewport size, which shows as contours popping in late. A
pre-rendered bitmap only has to be decoded. Rerun this after editing topo.svg:

    python backdrop.py

Needs rsvg-convert and Pillow.
"""

import subprocess
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageEnhance, ImageFilter

BG = Path(__file__).resolve().parent / "assets" / "bg"
W, H = 3840, 2160


def main():
    png = subprocess.run(
        ["rsvg-convert", "-w", str(W), "-h", str(H), str(BG / "topo.svg")],
        check=True,
        capture_output=True,
    ).stdout
    sharp = Image.open(BytesIO(png)).convert("RGB")
    sharp.save(BG / "topo.webp", quality=88, method=6)

    # Cards show this through their tint instead of a live backdrop-filter:
    # about blur(4.5px) saturate(1.2) at the scale the backdrop is drawn, and
    # smooth enough to store at half resolution.
    half = sharp.resize((W // 2, H // 2), Image.LANCZOS)
    soft = ImageEnhance.Color(half.filter(ImageFilter.GaussianBlur(3))).enhance(1.2)
    soft.save(BG / "topo-blur.webp", quality=85, method=6)

    for f in ("topo.webp", "topo-blur.webp"):
        print(f, (BG / f).stat().st_size // 1024, "KiB")


if __name__ == "__main__":
    main()
