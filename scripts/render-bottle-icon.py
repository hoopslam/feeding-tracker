"""Draw the Baby Log launcher art: a pastel bottle, no heart.

Writes the Expo icon, adaptive foreground, monochrome, splash, and favicon.
The charcoal background matches palette.night.bg in src/ui/theme.ts.
"""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1] / "assets" / "images"
BG = (42, 38, 34, 255)  # #2A2622
INK = (36, 28, 24, 255)  # #241C18
SKY = (220, 239, 255, 255)  # #DCEFFF
MINT = (224, 247, 242, 255)  # #E0F7F2
CREAM = (255, 251, 215, 255)  # #FFFBD7
PINK = (255, 214, 232, 255)  # #FFD6E8
WHITE = (255, 255, 255, 255)


def bottle(draw: ImageDraw.ImageDraw, fill: bool) -> None:
    outline = INK if fill else WHITE
    nipple = SKY if fill else WHITE
    collar = MINT if fill else WHITE
    body = CREAM if fill else WHITE
    milk = PINK if fill else WHITE
    width = 26

    # Body, then a flat milk line. No extra symbol inside the bottle.
    draw.rounded_rectangle((360, 340, 664, 860), radius=110, fill=body, outline=outline, width=width)
    if fill:
        draw.rectangle((400, 620, 624, 740), fill=milk)
        draw.line((400, 620, 624, 620), fill=outline, width=10)
    draw.rounded_rectangle((444, 250, 580, 390), radius=24, fill=body, outline=outline, width=width)
    draw.rounded_rectangle((400, 210, 624, 300), radius=28, fill=collar, outline=outline, width=width)
    draw.rounded_rectangle((470, 148, 554, 240), radius=42, fill=nipple, outline=outline, width=width)


def save(image: Image.Image, name: str) -> None:
    image.save(ROOT / name, "PNG")


def main() -> None:
    color = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    bottle(ImageDraw.Draw(color), fill=True)
    save(color, "android-icon-foreground.png")
    save(color, "splash-icon.png")

    icon = Image.new("RGBA", (1024, 1024), BG)
    icon.alpha_composite(color)
    save(icon, "icon.png")
    save(icon.resize((48, 48), Image.Resampling.LANCZOS), "favicon.png")

    save(Image.new("RGBA", (1024, 1024), BG), "android-icon-background.png")

    mono = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    bottle(ImageDraw.Draw(mono), fill=False)
    save(mono, "android-icon-monochrome.png")


if __name__ == "__main__":
    main()
