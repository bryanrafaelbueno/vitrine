"""Generate the Vitrine icon set from a small deterministic drawing.

Pillow is only a development dependency; the extension ships PNG files.
"""
from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "extension" / "assets"
ROOT_ASSETS = ROOT / "assets"


def lerp(a: int, b: int, t: float) -> int:
    return round(a + (b - a) * t)


def gradient(size: int, start: tuple[int, int, int], end: tuple[int, int, int]) -> Image.Image:
    image = Image.new("RGB", (size, size), start)
    pixels = image.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * (size - 1))
            pixels[x, y] = (
                lerp(start[0], end[0], t),
                lerp(start[1], end[1], t),
                lerp(start[2], end[2], t),
            )
    return image


def main() -> None:
    size = 1024
    background = gradient(size, (13, 58, 43), (29, 124, 89)).convert("RGBA")

    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=224, fill=255)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(background, (0, 0), mask)
    draw = ImageDraw.Draw(canvas)

    # Handle first, then the bag body hides its lower part.
    draw.arc(
        (392, 280, 632, 520),
        start=180,
        end=360,
        fill=(246, 255, 250, 255),
        width=52,
    )

    bag = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    bag_draw = ImageDraw.Draw(bag)
    bag_draw.rounded_rectangle(
        (264, 428, 760, 808),
        radius=76,
        fill=(250, 255, 252, 255),
    )
    # Subtle lower shade.
    shade = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    shade_draw = ImageDraw.Draw(shade)
    shade_draw.rounded_rectangle(
        (264, 650, 760, 808),
        radius=76,
        fill=(222, 245, 232, 255),
    )
    bag = Image.alpha_composite(bag, shade)
    canvas = Image.alpha_composite(canvas, bag)

    draw = ImageDraw.Draw(canvas)
    points = [(390, 620), (464, 700), (640, 508)]
    draw.line(points, fill=(23, 107, 77, 255), width=52, joint="curve")
    for x, y in points:
        draw.ellipse((x - 26, y - 26, x + 26, y + 26), fill=(23, 107, 77, 255))

    # Keep the mark a little away from the rounded corners.
    canvas = canvas.resize((512, 512), Image.Resampling.LANCZOS)
    OUT.mkdir(parents=True, exist_ok=True)
    ROOT_ASSETS.mkdir(parents=True, exist_ok=True)
    canvas.save(ROOT_ASSETS / "logo-512.png", optimize=True)

    for icon_size in (16, 32, 48, 128):
        resized = canvas.resize((icon_size, icon_size), Image.Resampling.LANCZOS)
        resized.save(OUT / f"icon-{icon_size}.png", optimize=True)
        if icon_size == 128:
            resized.save(ROOT_ASSETS / "logo-128.png", optimize=True)


if __name__ == "__main__":
    main()
