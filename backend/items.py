from uuid import UUID

from psycopg import Cursor
from psycopg.rows import DictRow


def create_item(
    cursor: Cursor[DictRow],
    space_id: UUID,
    name: str,
) -> UUID:
    cursor.execute(
        """
        INSERT INTO public.items (space_id, name)
        VALUES (%s, %s)
        RETURNING id;
        """,
        (space_id, name),
    )

    return cursor.fetchone()["id"]


def rename_item(
    cursor: Cursor[DictRow],
    item_id: UUID,
    name: str,
) -> None:
    cursor.execute(
        """
        UPDATE public.items
        SET name = %s
        WHERE id = %s
            AND name IS DISTINCT FROM %s;
        """,
        (name, item_id, name),
    )
