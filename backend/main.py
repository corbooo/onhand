import logging
from contextlib import asynccontextmanager
from time import perf_counter
from uuid import UUID

import httpx
from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from psycopg import Error, OperationalError
from psycopg_pool import PoolTimeout

from core.auth import get_current_user_id
from core.database import check_database, pool
from core.limits import RequestSizeLimit
from routers import inventories, items, lists, spaces

logger = logging.getLogger("uvicorn.error")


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

app.add_middleware(RequestSizeLimit)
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
async def log_request(request: Request, call_next):
    start = perf_counter()
    status_code = 500

    try:
        response = await call_next(request)
        status_code = response.status_code

        return response
    finally:
        elapsed = (perf_counter() - start) * 1000
        route = request.scope.get("route")
        path = getattr(route, "path", "unknown")

        level = logging.ERROR if status_code >= 500 else logging.WARNING if status_code >= 400 else logging.INFO

        logger.log(
            level,
            "%s %s | %s | %.1f ms",
            request.method,
            path,
            status_code,
            elapsed,
        )


@app.exception_handler(PoolTimeout)
@app.exception_handler(OperationalError)
async def handle_database_error(request: Request, exc: Exception):
    logger.error("Database operation failed: %s", type(exc).__name__)

    return JSONResponse(
        status_code=503,
        content={"detail": "Database temporarily unavailable"},
    )


app.include_router(inventories.router)
app.include_router(items.router)
app.include_router(lists.router)
app.include_router(spaces.router)


@app.get("/health", tags=["System"])
def health():
    return {"status": "ok"}


@app.get("/ready", tags=["System"])
def readiness():
    try:
        check_database()
    except (Error, PoolTimeout) as exc:
        logger.warning("Database readiness check failed: %s", type(exc).__name__)

        return JSONResponse(
            status_code=503,
            content={
                "status": "unavailable",
                "database": "disconnected",
            },
        )

    return {
        "status": "ok",
        "database": "connected",
    }


@app.get("/me", tags=["System"])
def get_me(user_id: UUID = Depends(get_current_user_id)):
    return {"user_id": user_id}
