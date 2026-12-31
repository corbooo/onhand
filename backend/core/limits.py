from math import ceil
from threading import Lock
from time import monotonic
from uuid import UUID

from fastapi import HTTPException
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

REQUEST_LIMIT = 300
WINDOW_SECONDS = 60
MAX_TRACKED_USERS = 10_000

request_counts: dict[UUID, int] = {}
window_start = monotonic()
rate_lock = Lock()


def enforce_rate_limit(user_id: UUID) -> None:
    global window_start

    with rate_lock:
        now = monotonic()

        if now - window_start >= WINDOW_SECONDS:
            request_counts.clear()
            window_start = now

        count = request_counts.get(user_id, 0)

        if count >= REQUEST_LIMIT or (user_id not in request_counts and len(request_counts) >= MAX_TRACKED_USERS):
            raise HTTPException(
                429, "Too many requests. Please try again shortly.", headers={"Retry-After": str(ceil(WINDOW_SECONDS - (now - window_start)))}
            )

        request_counts[user_id] = count + 1


MAX_BODY_BYTES = 128 * 1024
MAX_PHOTO_BYTES = 8 * 1024 * 1024


class RequestSizeLimit:
    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        is_photo = scope.get("method") == "POST" and scope.get("path") == "/imports/photo"
        body_limit = MAX_PHOTO_BYTES + 64 * 1024 if is_photo else MAX_BODY_BYTES

        body = bytearray()

        while True:
            message = await receive()

            if message["type"] == "http.disconnect":
                return

            chunk = message.get("body", b"")

            if len(body) + len(chunk) > body_limit:
                detail = "Choose a photo no larger than 8 MiB." if is_photo else "Request body is too large"
                response = JSONResponse(status_code=413, content={"detail": detail})

                await response(scope, receive, send)
                return

            body.extend(chunk)

            if not message.get("more_body", False):
                break

        del chunk, message
        delivered = False

        async def receive_body():
            nonlocal delivered

            if delivered:
                return await receive()

            delivered = True

            payload = bytes(body)
            body.clear()
            return {"type": "http.request", "body": payload, "more_body": False}

        await self.app(scope, receive_body, send)
