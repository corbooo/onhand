from uuid import UUID

from fastapi import APIRouter, Depends
from psycopg import Cursor, sql
from psycopg.rows import DictRow

from core.auth import get_current_user_id
from core.database import get_connection
from core.permissions import SPACE_ACCESS_CONDITION, ResourceType, lock_accessible_resource
from schemas import SpaceResourceResponse
from services.resources import PREFERENCE_MATCH

router = APIRouter(prefix="/pins", tags=["Pins"])


def read_pins(cursor: Cursor[DictRow], user_id: UUID) -> list[DictRow]:
    cursor.execute(
        sql.SQL(
            """
            SELECT r.id, r.space_id, r.name, r.type
            FROM public.resource_preferences AS p
            JOIN public.resources AS r ON {match}
            JOIN public.spaces AS s ON s.id = r.space_id
            WHERE p.user_id = %s AND p.pinned_at IS NOT NULL AND {access}
            ORDER BY p.pinned_at, p.id;
            """
        ).format(match=PREFERENCE_MATCH, access=SPACE_ACCESS_CONDITION),
        (user_id, user_id),
    )

    return cursor.fetchall()


@router.get("", response_model=list[SpaceResourceResponse])
def get_pins(user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn, conn.cursor() as cursor:
        return read_pins(cursor, user_id)


@router.post("/{resource_type}/{resource_id}", response_model=list[SpaceResourceResponse])
def pin_resource(resource_type: ResourceType, resource_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    column = sql.Identifier(f"{resource_type}_id")

    with get_connection() as conn, conn.cursor() as cursor:
        lock_accessible_resource(cursor, resource_type, resource_id, user_id)

        cursor.execute(
            sql.SQL(
                """
                INSERT INTO public.resource_preferences (user_id, {column}, pinned_at)
                VALUES (%s, %s, now())
                ON CONFLICT (user_id, {column}) DO UPDATE SET pinned_at = EXCLUDED.pinned_at
                WHERE resource_preferences.pinned_at IS NULL;
                """
            ).format(column=column),
            (user_id, resource_id),
        )
        return read_pins(cursor, user_id)


@router.delete("/{resource_type}/{resource_id}", response_model=list[SpaceResourceResponse])
def unpin_resource(resource_type: ResourceType, resource_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    column = sql.Identifier(f"{resource_type}_id")

    with get_connection() as conn, conn.cursor() as cursor:
        # A pin without an order owns the entire row. Otherwise keep the saved position.
        cursor.execute(
            sql.SQL("""
                DELETE FROM public.resource_preferences
                WHERE user_id = %s AND {column} = %s AND position IS NULL;
            """).format(column=column),
            (user_id, resource_id),
        )
        cursor.execute(
            sql.SQL("""
                UPDATE public.resource_preferences SET pinned_at = NULL
                WHERE user_id = %s AND {column} = %s AND position IS NOT NULL AND pinned_at IS NOT NULL;
            """).format(column=column),
            (user_id, resource_id),
        )
        return read_pins(cursor, user_id)
