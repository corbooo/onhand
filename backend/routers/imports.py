import subprocess
from threading import BoundedSemaphore
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from starlette.datastructures import UploadFile

from core.auth import get_current_user_id
from core.limits import MAX_PHOTO_BYTES
from services.ocr import recognize_photo

router = APIRouter(tags=["Imports"])
ocr_slot = BoundedSemaphore(1)


async def photo_bytes(request: Request) -> bytes:
    media_type = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
    if media_type in {"application/octet-stream", "image/jpeg", "image/png", "image/webp"}:
        return await request.body()

    # Some app builds send a multipart field named "photo".
    if media_type == "multipart/form-data":
        async with request.form(max_files=1, max_fields=0) as form:
            photo = form.get("photo")
            if isinstance(photo, UploadFile):
                return await photo.read(MAX_PHOTO_BYTES + 1)
        raise HTTPException(422, "Choose a photo to upload.")
    raise HTTPException(415, "Choose a JPEG, PNG or WebP photo.")


@router.post("/imports/photo")
def import_photo(user_id: UUID = Depends(get_current_user_id), data: bytes = Depends(photo_bytes)):
    if not ocr_slot.acquire(blocking=False):
        raise HTTPException(429, "Photo recognition is busy. Try again shortly.")

    try:
        if len(data) > MAX_PHOTO_BYTES:
            raise HTTPException(413, "Choose a photo no larger than 8 MiB.")

        text = recognize_photo(data)

        if not text:
            raise HTTPException(422, "No readable text found. Try a clearer photo with one item per line.")

        if len(text.encode("utf-8")) > 256 * 1024:
            raise HTTPException(422, "The recognized text is too long.")

        return {"text": text}

    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc

    except FileNotFoundError as exc:
        raise HTTPException(503, "Photo scanning is unavailable on this server. Paste the list or choose a text file instead.") from exc

    except subprocess.TimeoutExpired as exc:
        raise HTTPException(504, "Reading took too long. Try cropping the photo.") from exc

    except (OSError, subprocess.SubprocessError) as exc:
        raise HTTPException(503, "Photo recognition is temporarily unavailable.") from exc

    finally:
        ocr_slot.release()
