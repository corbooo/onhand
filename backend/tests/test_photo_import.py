import unittest
from io import BytesIO
from subprocess import CompletedProcess, TimeoutExpired
from unittest.mock import patch
from uuid import uuid4

from fastapi import FastAPI
from fastapi.testclient import TestClient
from PIL import Image

from core.auth import get_current_user_id
from core.limits import MAX_BODY_BYTES, MAX_PHOTO_BYTES, RequestSizeLimit
from routers import imports
from services.ocr import prepare_image, recognize_photo, recognize_text


class PhotoImportTests(unittest.TestCase):
    def setUp(self):
        app = FastAPI()
        app.add_middleware(RequestSizeLimit)
        app.include_router(imports.router)
        app.dependency_overrides[get_current_user_id] = uuid4
        self.client = self.enterContext(TestClient(app))

    def upload(self, data):
        return self.client.post("/imports/photo", content=data, headers={"Content-Type": "application/octet-stream"})

    @patch("services.ocr.subprocess.run")
    def test_only_empty_scan_retries_with_remaining_time(self, run):
        milk = CompletedProcess([], 0, "Milk\n")
        run.side_effect = [milk, CompletedProcess([], 0, "  "), milk]
        self.assertEqual(recognize_text("clean.png"), "Milk")
        self.assertEqual(run.call_count, 1)
        with patch("services.ocr.monotonic", side_effect=[0, 0, 9]):
            self.assertEqual(recognize_text("shadow.png"), "Milk")
        self.assertIn("thresholding_method=2", run.call_args.args[0])
        self.assertEqual(run.call_args.kwargs["timeout"], 6)

    def test_raw_and_legacy_uploads(self):
        data = b"x" * (MAX_BODY_BYTES + 1)
        with patch.object(imports, "recognize_photo", return_value="2 Apples") as recognize:
            self.assertEqual(self.upload(data).json(), {"text": "2 Apples"})
            recognize.assert_called_once_with(data)
            response = self.client.post("/imports/photo", files={"photo": ("list.jpg", data)})
            self.assertEqual(response.json(), {"text": "2 Apples"})
            recognize.assert_called_with(data)

    def test_rejects_invalid_or_oversized_photo(self):
        self.assertEqual(self.upload(b"invalid").status_code, 422)
        self.assertEqual(self.upload(b"x" * (MAX_PHOTO_BYTES + 1)).status_code, 413)

    def test_transparent_text_keeps_contrast(self):
        for ink in (0, 255):
            image = Image.new("RGBA", (100, 40))
            image.paste((ink, ink, ink, 255), (20, 10, 80, 20))
            clean = prepare_image(image)
            self.assertEqual(clean.size, (200, 80))
            self.assertEqual(clean.getpixel((0, 0)), 255)
            self.assertEqual(clean.getpixel((100, 30)), 0)

    def test_dark_webp_is_normalized_before_ocr(self):
        image = Image.new("RGB", (200, 80), "#202020")
        image.paste("white", (50, 20, 150, 60))
        data = BytesIO()
        image.save(data, "WEBP", lossless=True)

        def check_image(path):
            with Image.open(path) as clean:
                self.assertEqual(clean.mode, "L")
                self.assertGreater(clean.getpixel((0, 0)), clean.getpixel((200, 80)))
            return "Milk"

        with patch("services.ocr.recognize_text", side_effect=check_image):
            self.assertEqual(recognize_photo(data.getvalue()), "Milk")

    def test_recognition_recovers_after_failure(self):
        with patch.object(imports, "recognize_photo", side_effect=[FileNotFoundError(), TimeoutExpired("tesseract", 15), "", "Milk"]):
            for status in (503, 504, 422, 200):
                self.assertEqual(self.upload(b"photo").status_code, status)
