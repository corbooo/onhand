from uuid import UUID

from fastapi import HTTPException
from psycopg import Cursor
from psycopg.rows import DictRow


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
