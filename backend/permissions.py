
from typing import Literal
from uuid import UUID

from fastapi import HTTPException
from psycopg import Cursor, sql
from psycopg.rows import DictRow

ResourceType = Literal["list", "inventory"]

RESOURCE_TABLES = {
    "list": "lists",
    "inventory": "inventories",
}


def require_owned_space(
    cursor: Cursor[DictRow], space_id: UUID, user_id: UUID
) -> None:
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


def lock_owned_resource(
    cursor: Cursor[DictRow],
    resource_type: ResourceType,
    resource_id: UUID,
    user_id: UUID,
) -> None:
    table = sql.Identifier("public", RESOURCE_TABLES[resource_type])

    cursor.execute(
        sql.SQL(
            """
            SELECT r.id
            FROM {} AS r
            JOIN public.spaces AS s ON r.space_id = s.id
            WHERE r.id = %s AND s.owner_id = %s
            FOR UPDATE OF r;
            """
        ).format(table),
        (resource_id, user_id),
    )

    if cursor.fetchone() is None:
        raise HTTPException(
            status_code=404,
            detail=f"{resource_type.capitalize()} not found",
        )


def lock_owned_list(
    cursor: Cursor[DictRow], list_id: UUID, user_id: UUID
) -> None:
    lock_owned_resource(cursor, "list", list_id, user_id)


def lock_owned_inventory(
    cursor: Cursor[DictRow], inventory_id: UUID, user_id: UUID
) -> None:
    lock_owned_resource(cursor, "inventory", inventory_id, user_id)
