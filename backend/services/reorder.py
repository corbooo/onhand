from typing import Literal
from uuid import UUID

from fastapi import HTTPException
from psycopg import sql

from core.database import get_connection
from core.permissions import ResourceType, lock_accessible_resource, require_space_access

Collection = Literal["list_items", "inventory_items", "inventory_folders"]

COLLECTIONS: dict[Collection, tuple[ResourceType, str, str]] = {
    "list_items": ("list", "list_id", "item"),
    "inventory_items": ("inventory", "inventory_id", "item"),
    "inventory_folders": ("inventory", "inventory_id", "folder"),
}


def reorder_collection(collection: Collection, resource_id: UUID, user_id: UUID, ordered_ids: list[UUID]) -> None:
    resource_type, parent_column, child_type = COLLECTIONS[collection]

    requested_ids = set(ordered_ids)

    if len(ordered_ids) != len(requested_ids):
        raise HTTPException(422, f"Duplicate {child_type} IDs")

    table = sql.Identifier("public", collection)
    parent = sql.Identifier(parent_column)

    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_accessible_resource(cursor, resource_type, resource_id, user_id)

            cursor.execute(
                sql.SQL(
                    """
                    SELECT id
                    FROM {table}
                    WHERE {parent} = %s;
                    """
                ).format(table=table, parent=parent),
                (resource_id,),
            )

            existing_ids = {row["id"] for row in cursor.fetchall()}

            if existing_ids != requested_ids:
                raise HTTPException(409, f"{resource_type.capitalize()} {child_type}s have changed. Refresh and try again.")

            cursor.execute(
                sql.SQL(
                    """
                    UPDATE {table} AS item
                    SET position = ordered.new_position - 1
                    FROM unnest(%s::uuid[]) WITH ORDINALITY
                        AS ordered(id, new_position)
                    WHERE item.id = ordered.id
                        AND item.{parent} = %s
                        AND item.position IS DISTINCT FROM ordered.new_position - 1;
                    """
                ).format(table=table, parent=parent),
                (ordered_ids, resource_id),
            )


def reorder_resources(space_id: UUID, user_id: UUID, resources: list[tuple[ResourceType, UUID]]) -> None:
    requested = set(resources)
    if len(requested) != len(resources):
        raise HTTPException(422, "Duplicate resources")

    with get_connection() as conn, conn.cursor() as cursor:
        require_space_access(cursor, space_id, user_id)

        # Serialize saves for this space before checking the full resource set.
        cursor.execute("SELECT id FROM public.spaces WHERE id = %s FOR UPDATE", (space_id,))
        if cursor.fetchone() is None:
            raise HTTPException(404, "Space not found")

        cursor.execute(
            """
            SELECT 'list' AS type, id FROM public.lists WHERE space_id = %s
            UNION ALL
            SELECT 'inventory' AS type, id FROM public.inventories WHERE space_id = %s;
            """,
            (space_id, space_id),
        )
        existing = {(row["type"], row["id"]) for row in cursor.fetchall()}
        if requested != existing:
            raise HTTPException(409, "Resources have changed. Refresh and try again.")

        for kind, column in (("list", "list_id"), ("inventory", "inventory_id")):
            rows = [(user_id, key, index) for index, (resource_type, key) in enumerate(resources) if resource_type == kind]
            if rows:
                cursor.executemany(
                    sql.SQL(
                        """
                        INSERT INTO public.resource_positions (user_id, {column}, position)
                        VALUES (%s, %s, %s)
                        ON CONFLICT (user_id, {column}) DO UPDATE SET position = EXCLUDED.position
                        WHERE resource_positions.position IS DISTINCT FROM EXCLUDED.position;
                        """
                    ).format(column=sql.Identifier(column)),
                    rows,
                )
