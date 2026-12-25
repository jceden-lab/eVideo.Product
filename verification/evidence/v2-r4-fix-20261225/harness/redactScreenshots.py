"""Mask the bundled sample user-profile footer before sealing UI evidence."""

from pathlib import Path
from PIL import Image, ImageDraw


def main() -> None:
    directory = Path(__file__).resolve().parents[1] / "screenshots"
    for path in sorted(directory.glob("*.png")):
        with Image.open(path) as source:
            image = source.convert("RGB")
        width, height = image.size
        draw = ImageDraw.Draw(image)
        # The repository ships a sample local profile and the footer shows it in
        # the lower-left corner. Redact that region; project content is elsewhere.
        draw.rectangle((0, max(0, height - 75), min(290, width), height), fill=(232, 234, 238))
        image.save(path)
        print(f"redacted {path.name} {width}x{height}")


if __name__ == "__main__":
    main()
