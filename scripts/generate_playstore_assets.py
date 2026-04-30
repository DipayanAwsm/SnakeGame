from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "playstore" / "assets"
OUT.mkdir(parents=True, exist_ok=True)


def neon_logo(size: int) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    margin = int(size * 0.05)
    radius = int(size * 0.2)
    draw.rounded_rectangle(
        (margin, margin, size - margin, size - margin),
        radius=radius,
        fill=(10, 20, 38, 255),
        outline=(8, 247, 254, 95),
        width=max(2, size // 64),
    )

    points = [
        (int(size * 0.71), int(size * 0.24)),
        (int(size * 0.54), int(size * 0.17)),
        (int(size * 0.34), int(size * 0.24)),
        (int(size * 0.25), int(size * 0.4)),
        (int(size * 0.33), int(size * 0.53)),
        (int(size * 0.5), int(size * 0.56)),
        (int(size * 0.61), int(size * 0.57)),
        (int(size * 0.64), int(size * 0.64)),
        (int(size * 0.58), int(size * 0.71)),
        (int(size * 0.45), int(size * 0.75)),
        (int(size * 0.3), int(size * 0.72)),
    ]
    width = int(size * 0.09)
    draw.line(points, fill=(8, 247, 254, 255), width=width, joint="curve")

    head_r = int(size * 0.07)
    head_x = int(size * 0.69)
    head_y = int(size * 0.23)
    draw.ellipse((head_x - head_r, head_y - head_r, head_x + head_r, head_y + head_r), fill=(57, 255, 136, 255))
    eye_r = max(2, int(size * 0.012))
    draw.ellipse((head_x + eye_r, head_y - eye_r * 2, head_x + eye_r * 3, head_y), fill=(4, 16, 24, 255))

    return img


logo_1024 = neon_logo(1024)
logo_512 = logo_1024.resize((512, 512), Image.Resampling.LANCZOS)
logo_1024.save(OUT / "app-icon-1024.png", format="PNG")
logo_512.save(OUT / "app-icon-512.png", format="PNG")

feature = Image.new("RGB", (1024, 500), (7, 14, 28))
fg = ImageDraw.Draw(feature)

for i in range(500):
    alpha = i / 500
    r = int(7 + 20 * alpha)
    g = int(14 + 35 * alpha)
    b = int(28 + 48 * alpha)
    fg.line((0, i, 1024, i), fill=(r, g, b))

logo_big = logo_512.resize((260, 260), Image.Resampling.LANCZOS)
feature.paste(logo_big, (70, 120), logo_big)

try:
    title_font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 66)
    sub_font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial.ttf", 34)
except OSError:
    title_font = ImageFont.load_default()
    sub_font = ImageFont.load_default()

fg.text((370, 170), "NEON SNAKE RUSH", font=title_font, fill=(233, 240, 255))
fg.text((370, 255), "Swipe. Survive. Unlock.", font=sub_font, fill=(140, 169, 209))

feature.save(OUT / "feature-graphic-1024x500.png", format="PNG")
print("Generated Play Store assets:")
print("- playstore/assets/app-icon-512.png")
print("- playstore/assets/app-icon-1024.png")
print("- playstore/assets/feature-graphic-1024x500.png")
