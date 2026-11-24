from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from psycopg import Cursor
from psycopg.rows import DictRow

from auth import get_current_user_id
from database import get_connection
from schemas import SpaceResponse

router = APIRouter()


def require_owned_space(cursor: Cursor[DictRow], space_id: UUID, user_id: UUID) -> None:
    cursor.execute(
        """
        SELECT id
        FROM public.spaces
        WHERE id = %s AND owner_id = %s;
    """,
        (space_id, user_id),
    )

    if cursor.fetchone() is None:
        raise HTTPException(status_code=404, detail="Space not found")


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
