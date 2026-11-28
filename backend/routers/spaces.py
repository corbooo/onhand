from uuid import UUID

from fastapi import APIRouter, Depends

from auth import get_current_user_id
from database import get_connection
from schemas import SpaceResponse

router = APIRouter(tags=["Spaces"])


@router.get("/spaces", response_model=list[SpaceResponse])
def get_spaces(user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                SELECT id, name, is_personal
                FROM public.spaces
                WHERE owner_id = %s
                ORDER BY is_personal DESC, created_at;
            """,
                (user_id,),
            )

            return cursor.fetchall()
