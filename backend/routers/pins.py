from uuid import UUID

from fastapi import APIRouter, Depends
from psycopg import sql

from core.auth import get_current_user_id
from core.database import get_connection
from core.permissions import SPACE_ACCESS_CONDITION, ResourceType, lock_accessible_resource
from schemas import SpaceResourceResponse

router = APIRouter(prefix="/pins", tags=["Pins"])


@router.get("", response_model=list[SpaceResourceResponse])
def get_pins(user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                sql.SQL(
                    """
                    SELECT COALESCE(l.id, i.id) AS id,
                        s.id AS space_id,
                        COALESCE(l.name, i.name) AS name,
                        CASE WHEN p.list_id IS NOT NULL THEN 'list' ELSE 'inventory' END AS type
                    FROM public.resource_pins AS p
                    LEFT JOIN public.lists AS l ON p.list_id = l.id
                    LEFT JOIN public.inventories AS i ON p.inventory_id = i.id
                    JOIN public.spaces AS s ON s.id = COALESCE(l.space_id, i.space_id)
                    WHERE p.user_id = %s AND {access}
                    ORDER BY p.created_at, p.id;
                    """
                ).format(access=SPACE_ACCESS_CONDITION),
                (user_id, user_id),
            )

            return cursor.fetchall()


@router.post("/{resource_type}/{resource_id}", status_code=204)
def pin_resource(resource_type: ResourceType, resource_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    column = sql.Identifier(f"{resource_type}_id")

    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_accessible_resource(cursor, resource_type, resource_id, user_id)

            cursor.execute(
                sql.SQL(
                    """
                    INSERT INTO public.resource_pins (user_id, {column})
                    VALUES (%s, %s)
                    ON CONFLICT DO NOTHING;
                    """
                ).format(column=column),
                (user_id, resource_id),
            )


@router.delete("/{resource_type}/{resource_id}", status_code=204)
def unpin_resource(resource_type: ResourceType, resource_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        conn.execute(
            sql.SQL(
                """
                DELETE FROM public.resource_pins
                WHERE user_id = %s AND {column} = %s;
                """
            ).format(column=sql.Identifier(f"{resource_type}_id")),
            (user_id, resource_id),
        )
