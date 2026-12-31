import subprocess
from threading import BoundedSemaphore
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, UploadFile

from core.auth import get_current_user_id
from core.limits import MAX_PHOTO_BYTES
from services.ocr import recognize_photo

router = APIRouter(tags=["Imports"])
ocr_slot = BoundedSemaphore(1)


@router.post("/imports/photo")
def import_photo(photo: UploadFile, user_id: UUID = Depends(get_current_user_id)):
    if not ocr_slot.acquire(blocking=False):
        raise HTTPException(429, "Photo recognition is busy. Try again shortly.")

    try:
        data = photo.file.read(MAX_PHOTO_BYTES + 1)

        if len(data) > MAX_PHOTO_BYTES:
            raise HTTPException(413, "Choose a photo no larger than 8 MiB.")

        text = recognize_photo(data)

        if not text:
            raise HTTPException(422, "No readable text was found.")

        if len(text.encode("utf-8")) > 256 * 1024:
            raise HTTPException(422, "The recognized text is too long.")

        return {"text": text}

    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc

    except (OSError, subprocess.SubprocessError) as exc:
        raise HTTPException(503, "Photo recognition is temporarily unavailable.") from exc

    finally:
        ocr_slot.release()
