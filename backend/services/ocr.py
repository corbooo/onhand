import subprocess
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image, ImageOps


def recognize_text(image_path: str | Path) -> str:
    result = subprocess.run(
        ["tesseract", str(image_path), "stdout", "--psm", "6"], capture_output=True, text=True, encoding="utf-8", check=True, timeout=15
    )

    return result.stdout.strip()


MAX_IMAGE_PIXELS = 20_000_000


def recognize_photo(data: bytes) -> str:
    try:
        with Image.open(BytesIO(data), formats=("JPEG", "PNG")) as image:
            if image.width * image.height > MAX_IMAGE_PIXELS:
                raise ValueError("Choose a photo under 20 megapixels.")

            clean = ImageOps.exif_transpose(image).convert("RGB")

    except (OSError, Image.DecompressionBombError) as exc:
        raise ValueError("Choose a valid JPEG or PNG image.") from exc

    with clean, TemporaryDirectory() as directory:
        path = Path(directory) / "photo.png"

        clean.save(path)

        return recognize_text(path)
