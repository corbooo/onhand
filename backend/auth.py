from uuid import UUID

import httpx
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

import config
from limits import enforce_rate_limit

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user_id(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> UUID:
    if credentials is None:
        raise HTTPException(status_code=401, detail="Authentication required")

    try:
        response = request.app.state.auth_client.get(
            f"{config.SUPABASE_URL}/auth/v1/user",
            headers={
                "apikey": config.SUPABASE_PUBLISHABLE_KEY,
                "Authorization": f"Bearer {credentials.credentials}",
            },
        )
    except httpx.RequestError:
        raise HTTPException(status_code=503, detail="Authentication service unavailable")

    if response.status_code in (401, 403):
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    if response.status_code != 200:
        raise HTTPException(status_code=503, detail="Authentication service error")

    try:
        user_id = UUID(response.json()["id"])
    except (KeyError, TypeError, ValueError):
        raise HTTPException(
            status_code=502,
            detail="Invalid authentication response",
        )

    enforce_rate_limit(user_id)

    return user_id
