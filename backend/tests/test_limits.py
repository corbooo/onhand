import unittest
from unittest.mock import patch
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Request
from fastapi.testclient import TestClient

from core import limits


class RateLimitTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.object(limits, "request_counts", {}))
        self.enterContext(patch.object(limits, "window_start", 100.0))
        self.enterContext(patch.object(limits, "REQUEST_LIMIT", 3))
        self.clock = self.enterContext(patch.object(limits, "monotonic", return_value=100.0))
        self.user_id = uuid4()

    def test_limit_rejects_next_request(self):
        for _ in range(3):
            limits.enforce_rate_limit(self.user_id)

        with self.assertRaises(HTTPException) as caught:
            limits.enforce_rate_limit(self.user_id)

        self.assertEqual(caught.exception.status_code, 429)
        self.assertEqual(caught.exception.headers["Retry-After"], "60")

    def test_users_have_separate_counters(self):
        for _ in range(3):
            limits.enforce_rate_limit(self.user_id)
        limits.enforce_rate_limit(uuid4())

    def test_window_resets(self):
        for _ in range(3):
            limits.enforce_rate_limit(self.user_id)
        self.clock.return_value = 160.0
        limits.enforce_rate_limit(self.user_id)
        self.assertEqual(limits.request_counts[self.user_id], 1)

    def test_tracking_capacity_is_bounded(self):
        with patch.object(limits, "MAX_TRACKED_USERS", 1):
            limits.enforce_rate_limit(self.user_id)
            with self.assertRaises(HTTPException) as caught:
                limits.enforce_rate_limit(uuid4())
            self.assertEqual(caught.exception.status_code, 429)
            self.assertEqual(len(limits.request_counts), 1)


class RequestSizeTests(unittest.TestCase):
    def setUp(self):
        app = FastAPI()
        app.add_middleware(limits.RequestSizeLimit)

        @app.post("/echo")
        async def echo(request: Request):
            return {"length": len(await request.body())}

        self.client = self.enterContext(TestClient(app))
        self.enterContext(patch.object(limits, "MAX_BODY_BYTES", 32))

    def test_empty_body(self):
        response = self.client.post("/echo", content=b"")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"length": 0})

    def test_body_at_limit(self):
        response = self.client.post("/echo", content=b"x" * 32)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"length": 32})

    def test_oversized_body(self):
        response = self.client.post("/echo", content=b"x" * 33)
        self.assertEqual(response.status_code, 413)


class StreamingRequestSizeTests(unittest.IsolatedAsyncioTestCase):
    async def test_limit_counts_multiple_chunks(self):
        async def downstream(scope, receive, send):
            self.fail("An oversized request must not reach the endpoint")

        chunks = iter(
            [
                {"type": "http.request", "body": b"a" * 20, "more_body": True},
                {"type": "http.request", "body": b"b" * 13, "more_body": False},
            ]
        )
        messages = []

        async def receive():
            return next(chunks)

        async def send(message):
            messages.append(message)

        with patch.object(limits, "MAX_BODY_BYTES", 32):
            await limits.RequestSizeLimit(downstream)({"type": "http"}, receive, send)

        self.assertEqual(messages[0]["status"], 413)
