"""Draw the Baby Log launcher art: a pastel bottle, no heart.

Writes the Expo icon, adaptive foreground, monochrome, splash, and favicon.
The charcoal background matches palette.night.bg in src/ui/theme.ts.
"""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1] / "assets" / "images"
BG = (232, 152, 138, 255)  # primaryButton #E8988A
INK = (36, 28, 24, 255)  # #241C18
SKY = (220, 239, 255, 255)  # #DCEFFF
MINT = (224, 247, 242, 255)  # #E0F7F2
CREAM = (255, 251, 215, 255)  # #FFFBD7
MILK = (255, 255, 255, 255)
WHITE = (255, 255, 255, 255)


def bottle(draw: ImageDraw.ImageDraw, fill: bool) -> None:
    outline = INK if fill else WHITE
    nipple = SKY if fill else WHITE
    collar = MINT if fill else WHITE
    body = CREAM if fill else WHITE
    milk = MILK if fill else WHITE
    width = 26

    # Short, chubby bottle: nipple, cap, wide rounded body, white milk.
    draw.rounded_rectangle((250, 430, 774, 900), radius=180, fill=body, outline=outline, width=width)
    if fill:
        draw.rounded_rectangle((300, 640, 724, 860), radius=140, fill=milk)
        draw.line((320, 640, 704, 640), fill=outline, width=12)
    draw.rounded_rectangle((400, 340, 624, 470), radius=36, fill=body, outline=outline, width=width)
    draw.rounded_rectangle((330, 250, 694, 380), radius=48, fill=collar, outline=outline, width=width)
    draw.rounded_rectangle((456, 150, 568, 280), radius=56, fill=nipple, outline=outline, width=width)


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
