"""Draw the launcher from the Tabler baby-bottle outline.

The in-app icon is the same path in src/ui/icons.tsx (MIT, Tabler Icons).
Background is the Day sleep color #A99BFF. The bottle is light gray #EEEEF3,
and it is centered inside the adaptive-icon safe zone.
"""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1] / "assets" / "images"
BG = (169, 155, 255, 255)  # Day sleep #A99BFF
INK = (238, 238, 243, 255)  # Light gray #EEEEF3
SCALE = 28
ORIGIN = (1024 - 24 * SCALE) / 2
STROKE = int(2 * SCALE)
SAFE = int(1024 * 0.60)


def pt(x: float, y: float) -> tuple[float, float]:
    return (ORIGIN + x * SCALE, ORIGIN + y * SCALE)


def bottle(draw: ImageDraw.ImageDraw, color: tuple[int, int, int, int]) -> None:
    # Body, shoulder, collar, nipple, and milk line on the 24 grid.
    body = (*pt(7, 10), *pt(17, 22))
    draw.rounded_rectangle(body, radius=2 * SCALE, outline=color, width=STROKE)
    draw.line([pt(5, 10), pt(19, 10)], fill=color, width=STROKE)
    draw.line([pt(8, 6), pt(16, 6)], fill=color, width=STROKE)
    nipple = (*pt(9, 3), *pt(15, 6))
    draw.rounded_rectangle(nipple, radius=SCALE, outline=color, width=STROKE)
    draw.line([pt(7, 15), pt(17, 15)], fill=color, width=STROKE)


def centered(color: tuple[int, int, int, int]) -> Image.Image:
    layer = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    bottle(ImageDraw.Draw(layer), color)
    bbox = layer.getbbox()
    if bbox is None:
        return layer
    cropped = layer.crop(bbox)
    scale = SAFE / max(cropped.size)
    resized = cropped.resize((max(1, round(cropped.width * scale)), max(1, round(cropped.height * scale))), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    canvas.alpha_composite(resized, ((1024 - resized.width) // 2, (1024 - resized.height) // 2))
    return canvas


def save(image: Image.Image, name: str) -> None:
    image.save(ROOT / name, "PNG")


def main() -> None:
    foreground = centered(INK)
    save(foreground, "android-icon-foreground.png")
    save(foreground, "splash-icon.png")

    icon = Image.new("RGBA", (1024, 1024), BG)
    icon.alpha_composite(foreground)
    save(icon, "icon.png")
    save(icon.resize((48, 48), Image.Resampling.LANCZOS), "favicon.png")

    save(Image.new("RGBA", (1024, 1024), BG), "android-icon-background.png")
    save(centered((255, 255, 255, 255)), "android-icon-monochrome.png")


if __name__ == "__main__":
    main()
