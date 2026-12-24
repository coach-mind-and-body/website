#!/usr/bin/env python3
"""Build tvOS app-icon and Top Shelf images from the iOS Habit Tracker mark."""
from __future__ import annotations

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT.parent / "HabitTracker" / "HabitTracker" / "Assets.xcassets" / "AppIcon.appiconset" / "AppIcon.png"
ASSETS = ROOT / "HabitTrackerTV" / "Assets.xcassets"
PEACH = (245, 214, 196, 255)
FOREST = (45, 59, 45, 255)
CREAM = (250, 245, 245, 255)


def fit_logo(canvas: Image.Image, logo: Image.Image, scale: float) -> None:
    target = int(min(canvas.size) * scale)
    mark = logo.copy()
    mark.thumbnail((target, target), Image.Resampling.LANCZOS)
    x = (canvas.width - mark.width) // 2
    y = (canvas.height - mark.height) // 2
    canvas.paste(mark, (x, y), mark if mark.mode == "RGBA" else None)


def save_icon(logo: Image.Image, size: tuple[int, int], path: Path) -> None:
    canvas = Image.new("RGBA", size, PEACH)
    fit_logo(canvas, logo, 0.78)
    path.parent.mkdir(parents=True, exist_ok=True)
    canvas.convert("RGB").save(path, "PNG")


def save_shelf(logo: Image.Image, size: tuple[int, int], path: Path) -> None:
    canvas = Image.new("RGBA", size, FOREST)
    fit_logo(canvas, logo, 0.62)
    path.parent.mkdir(parents=True, exist_ok=True)
    canvas.convert("RGB").save(path, "PNG")


def main() -> None:
    logo = Image.open(SRC).convert("RGBA")
    icon_dir = ASSETS / "AppIcon.appiconset"
    save_icon(logo, (400, 240), icon_dir / "icon-400x240.png")
    save_icon(logo, (800, 480), icon_dir / "icon-800x480.png")
    save_icon(logo, (1280, 768), icon_dir / "icon-1280x768.png")
    shelf = ASSETS / "TopShelf.imageset"
    save_shelf(logo, (1920, 720), shelf / "topshelf.png")
    save_shelf(logo, (3840, 1440), shelf / "topshelf@2x.png")
    wide = ASSETS / "TopShelfWide.imageset"
    save_shelf(logo, (2320, 720), wide / "topshelf-wide.png")
    save_shelf(logo, (4640, 1440), wide / "topshelf-wide@2x.png")
    print("Wrote tvOS icons and Top Shelf images")


if __name__ == "__main__":
    main()
