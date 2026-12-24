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

SPACE_ACCESS_CONDITION = sql.SQL(
    """
    %s IN (
        SELECT s.owner_id

        UNION ALL

        SELECT m.user_id
        FROM public.space_members AS m
        WHERE m.space_id = s.id
            AND NOT s.is_personal
    )
    """
)


def require_space_access(cursor: Cursor[DictRow], space_id: UUID, user_id: UUID) -> None:
    cursor.execute(
        sql.SQL(
            """
            SELECT s.id
            FROM public.spaces AS s
            WHERE s.id = %s AND {access};
            """
        ).format(access=SPACE_ACCESS_CONDITION),
        (space_id, user_id),
    )

    if cursor.fetchone() is None:
        raise HTTPException(status_code=404, detail="Space not found")


def require_shared_space_owner(
    cursor: Cursor[DictRow],
    space_id: UUID,
    user_id: UUID,
) -> None:
    cursor.execute(
        """
        SELECT id
        FROM public.spaces
        WHERE id = %s
            AND owner_id = %s
            AND NOT is_personal;
        """,
        (space_id, user_id),
    )

    if cursor.fetchone() is None:
        raise HTTPException(
            status_code=404,
            detail="Shared space not found",
        )


def get_accessible_resource_space_id(
    cursor: Cursor[DictRow],
    resource_type: ResourceType,
    resource_id: UUID,
    user_id: UUID,
    *,
    lock: bool = False,
) -> UUID:
    table = sql.Identifier("public", RESOURCE_TABLES[resource_type])

    cursor.execute(
        sql.SQL(
            """
            SELECT r.space_id
            FROM {table} AS r
            JOIN public.spaces AS s ON r.space_id = s.id
            WHERE r.id = %s AND {access}
            {lock_clause};
            """
        ).format(table=table, access=SPACE_ACCESS_CONDITION, lock_clause=sql.SQL("FOR UPDATE OF r" if lock else "")),
        (resource_id, user_id),
    )

    resource = cursor.fetchone()

    if resource is None:
        raise HTTPException(
            status_code=404,
            detail=f"{resource_type.capitalize()} not found",
        )

    return resource["space_id"]


def lock_accessible_resource(
    cursor: Cursor[DictRow],
    resource_type: ResourceType,
    resource_id: UUID,
    user_id: UUID,
) -> UUID:
    return get_accessible_resource_space_id(cursor, resource_type, resource_id, user_id, lock=True)


def lock_accessible_list(
    cursor: Cursor[DictRow],
    list_id: UUID,
    user_id: UUID,
) -> UUID:
    return lock_accessible_resource(cursor, "list", list_id, user_id)


def lock_accessible_inventory(
    cursor: Cursor[DictRow],
    inventory_id: UUID,
    user_id: UUID,
) -> UUID:
    return lock_accessible_resource(cursor, "inventory", inventory_id, user_id)
