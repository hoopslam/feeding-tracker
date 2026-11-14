"""Draw the launcher from the Tabler baby-bottle outline.

The in-app icon is the same path in src/ui/icons.tsx (MIT, Tabler Icons).
Background is Day sky #EEF7FF. The bottle outline is Storybook indigo so it reads on that sky.
"""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1] / "assets" / "images"
BG = (238, 247, 255, 255)  # Day sky #EEF7FF
INK = (30, 27, 75, 255)  # Storybook indigo #1E1B4B
SCALE = 28
ORIGIN = (1024 - 24 * SCALE) / 2
STROKE = int(2 * SCALE)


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


def save(image: Image.Image, name: str) -> None:
    image.save(ROOT / name, "PNG")


def main() -> None:
    color = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    bottle(ImageDraw.Draw(color), INK)
    save(color, "android-icon-foreground.png")
    save(color, "splash-icon.png")

    icon = Image.new("RGBA", (1024, 1024), BG)
    icon.alpha_composite(color)
    save(icon, "icon.png")
    save(icon.resize((48, 48), Image.Resampling.LANCZOS), "favicon.png")

    save(Image.new("RGBA", (1024, 1024), BG), "android-icon-background.png")

    mono = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    bottle(ImageDraw.Draw(mono), (255, 255, 255, 255))
    save(mono, "android-icon-monochrome.png")


if __name__ == "__main__":
    main()
