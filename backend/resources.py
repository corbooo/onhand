from uuid import UUID

from fastapi import HTTPException
from psycopg import sql

from database import get_connection
from permissions import (
    RESOURCE_TABLES,
    SPACE_ACCESS_CONDITION,
    ResourceType,
    lock_accessible_resource,
)


def create_resource(
    resource_type: ResourceType,
    space_id: UUID,
    user_id: UUID,
    name: str,
):
    table = sql.Identifier("public", RESOURCE_TABLES[resource_type])

    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                sql.SQL(
                    """
                    INSERT INTO {table} (space_id, name)
                    SELECT s.id, %s
                    FROM public.spaces AS s
                    WHERE s.id = %s AND {access}
                    RETURNING id, space_id, name;
                    """
                ).format(table=table, access=SPACE_ACCESS_CONDITION),
                (name, space_id, user_id),
            )

            resource = cursor.fetchone()

            if resource is None:
                raise HTTPException(status_code=404, detail="Space not found")

            return resource


def rename_resource(
    resource_type: ResourceType,
    resource_id: UUID,
    user_id: UUID,
    name: str,
):
    table = sql.Identifier("public", RESOURCE_TABLES[resource_type])

    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                sql.SQL(
                    """
                    UPDATE {table} AS r
                    SET name = %s
                    FROM public.spaces AS s
                    WHERE r.id = %s
                        AND r.space_id = s.id
                        AND {access}
                    RETURNING r.id, r.space_id, r.name;
                    """
                ).format(table=table, access=SPACE_ACCESS_CONDITION),
                (name, resource_id, user_id),
            )

            resource = cursor.fetchone()

            if resource is None:
                raise HTTPException(
                    status_code=404,
                    detail=f"{resource_type.capitalize()} not found",
                )

            return resource


def delete_resource(
    resource_type: ResourceType,
    resource_id: UUID,
    user_id: UUID,
) -> None:
    table = sql.Identifier("public", RESOURCE_TABLES[resource_type])

    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_accessible_resource(cursor, resource_type, resource_id, user_id)

            cursor.execute(
                sql.SQL(
                    """
                    DELETE FROM {table}
                    WHERE id = %s;
                    """
                ).format(table=table),
                (resource_id,),
            )
