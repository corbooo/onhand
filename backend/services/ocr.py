import subprocess
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from time import monotonic

from PIL import Image, ImageOps, ImageStat

MAX_IMAGE_PIXELS = 20_000_000
OCR_TIMEOUT = 15


def recognize_text(image_path: str | Path) -> str:
    deadline = monotonic() + OCR_TIMEOUT
    command = ["tesseract", str(image_path), "stdout", "--psm", "6"]
    # Keep clean scans fast. Local thresholding can recover text in a shadow.
    for options in ([], ["-c", "thresholding_method=2"]):
        remaining = deadline - monotonic()
        if remaining <= 0:
            raise subprocess.TimeoutExpired(command, OCR_TIMEOUT)
        result = subprocess.run(command + options, capture_output=True, text=True, encoding="utf-8", check=True, timeout=remaining)
        if text := result.stdout.strip():
            return text
    return ""


def prepare_image(image: Image.Image) -> Image.Image:
    ImageOps.exif_transpose(image, in_place=True)
    gray = image.convert("L")
    if image.mode in ("RGBA", "LA") or "transparency" in image.info:
        # Transparent screenshots can contain either light or dark lettering.
        alpha = image.convert("RGBA").getchannel("A")
        if alpha.getextrema()[1] == 0:
            raise ValueError("This image is fully transparent.")
        background = 0 if ImageStat.Stat(gray, mask=alpha).mean[0] > 127 else 255
        gray.paste(background, mask=ImageOps.invert(alpha))

    if ImageStat.Stat(gray).median[0] < 128:
        gray = ImageOps.invert(gray)
    gray = ImageOps.autocontrast(gray)
    if max(gray.size) < 1200:
        gray = gray.resize((gray.width * 2, gray.height * 2), Image.Resampling.LANCZOS)
    return gray


def recognize_photo(data: bytes) -> str:
    try:
        with Image.open(BytesIO(data), formats=("JPEG", "PNG", "WEBP")) as image:
            if image.width * image.height > MAX_IMAGE_PIXELS:
                raise ValueError("Choose a photo under 20 megapixels.")

            clean = prepare_image(image)

    except (OSError, Image.DecompressionBombError) as exc:
        raise ValueError("Choose a valid JPEG, PNG or WebP image.") from exc

    with clean, TemporaryDirectory() as directory:
        path = Path(directory) / "photo.png"

        ImageOps.expand(clean, border=12, fill=255).save(path)

        return recognize_text(path)
