
from uuid import UUID

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from auth import get_current_user_id
from routers import inventories, lists, spaces


app = FastAPI(title="onhand API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:8081",
        "http://127.0.0.1:8081",
    ],
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(spaces.router)
app.include_router(lists.router)
app.include_router(inventories.router)


@app.get("/health", tags=["System"])
def health():
    return {"status": "ok"}


@app.get("/me", tags=["System"])
def get_me(user_id: UUID = Depends(get_current_user_id)):
    return {"user_id": user_id}
