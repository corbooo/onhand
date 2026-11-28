from uuid import UUID

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from time import perf_counter
from contextlib import asynccontextmanager
from database import pool
import httpx

from auth import get_current_user_id
from routers import inventories, lists, spaces


@asynccontextmanager
async def lifespan(app: FastAPI):
    with (
        pool,
        httpx.Client(
            timeout=5,
            limits=httpx.Limits(
                max_connections=10,
                max_keepalive_connections=5,
                keepalive_expiry=60,
            ),
        ) as client,
    ):
        app.state.auth_client = client
        yield


app = FastAPI(title="onhand API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:8081",
        "http://127.0.0.1:8081",
    ],
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def measure_request_time(request: Request, call_next):
    start = perf_counter()

    response = await call_next(request)

    elapsed = (perf_counter() - start) * 1000
    route = request.scope.get("route")
    path = getattr(route, "path", "unknown")

    print(f"{request.method} {path} | {response.status_code} | {elapsed:.1f} ms")

    return response


app.include_router(spaces.router)
app.include_router(lists.router)
app.include_router(inventories.router)


@app.get("/health", tags=["System"])
def health():
    return {"status": "ok"}


@app.get("/me", tags=["System"])
def get_me(user_id: UUID = Depends(get_current_user_id)):
    return {"user_id": user_id}
