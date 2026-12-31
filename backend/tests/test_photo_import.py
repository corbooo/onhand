import unittest
from subprocess import TimeoutExpired
from unittest.mock import patch
from uuid import uuid4

from fastapi import FastAPI
from fastapi.testclient import TestClient

from core.auth import get_current_user_id
from core.limits import MAX_BODY_BYTES, MAX_PHOTO_BYTES, RequestSizeLimit
from routers import imports


class PhotoImportTests(unittest.TestCase):
    def setUp(self):
        app = FastAPI()
        app.add_middleware(RequestSizeLimit)
        app.include_router(imports.router)
        app.dependency_overrides[get_current_user_id] = uuid4
        self.client = self.enterContext(TestClient(app))

    def upload(self, data):
        return self.client.post("/imports/photo", content=data, headers={"Content-Type": "application/octet-stream"})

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

    def test_recognition_recovers_after_failure(self):
        with patch.object(imports, "recognize_photo", side_effect=[FileNotFoundError(), TimeoutExpired("tesseract", 15), "", "Milk"]):
            for status in (503, 504, 422, 200):
                self.assertEqual(self.upload(b"photo").status_code, status)
