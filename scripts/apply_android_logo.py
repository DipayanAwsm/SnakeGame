from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "playstore" / "assets" / "app-icon-1024.png"
RES = ROOT / "android" / "app" / "src" / "main" / "res"

if not SRC.exists():
    raise SystemExit(f"Missing source icon: {SRC}")

icon_sizes = {
    "mdpi": 48,
    "hdpi": 72,
    "xhdpi": 96,
    "xxhdpi": 144,
    "xxxhdpi": 192,
}

foreground_sizes = {
    "mdpi": 108,
    "hdpi": 162,
    "xhdpi": 216,
    "xxhdpi": 324,
    "xxxhdpi": 432,
}

src_img = Image.open(SRC).convert("RGBA")

for density, size in icon_sizes.items():
    out_dir = RES / f"mipmap-{density}"
    out_dir.mkdir(parents=True, exist_ok=True)
    resized = src_img.resize((size, size), Image.Resampling.LANCZOS)
    resized.save(out_dir / "ic_launcher.png", format="PNG")
    resized.save(out_dir / "ic_launcher_round.png", format="PNG")

for density, size in foreground_sizes.items():
    out_dir = RES / f"mipmap-{density}"
    out_dir.mkdir(parents=True, exist_ok=True)
    resized = src_img.resize((size, size), Image.Resampling.LANCZOS)
    resized.save(out_dir / "ic_launcher_foreground.png", format="PNG")

print("Updated Android launcher icons from playstore/assets/app-icon-1024.png")
