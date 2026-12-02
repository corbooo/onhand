from uuid import UUID

from fastapi import APIRouter, Depends

from auth import get_current_user_id
from database import get_connection
from permissions import require_owned_space
from schemas import RecentResourceResponse, SpaceResourceResponse, SpaceResponse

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


@router.get(
    "/spaces/{space_id}/resources",
    response_model=list[SpaceResourceResponse],
)
def get_space_resources(
    space_id: UUID,
    user_id: UUID = Depends(get_current_user_id),
):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            require_owned_space(cursor, space_id, user_id)

            cursor.execute(
                """
                SELECT id, space_id, name,
                    'list' AS type,
                    created_at,
                    0 AS sort_order
                FROM public.lists
                WHERE space_id = %s

                UNION ALL

                SELECT id, space_id, name,
                    'inventory' AS type,
                    created_at,
                    1 AS sort_order
                FROM public.inventories
                WHERE space_id = %s

                ORDER BY sort_order, created_at, id;
                """,
                (space_id, space_id),
            )

            return cursor.fetchall()


@router.get("/spaces/recent-resources", response_model=list[RecentResourceResponse])
def get_recent_resources(user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                SELECT l.id, l.space_id, l.name,
                       'list' AS type, l.updated_at
                FROM public.lists AS l
                JOIN public.spaces AS s ON l.space_id = s.id
                WHERE s.owner_id = %s

                UNION ALL

                SELECT i.id, i.space_id, i.name,
                       'inventory' AS type, i.updated_at
                FROM public.inventories AS i
                JOIN public.spaces AS s ON i.space_id = s.id
                WHERE s.owner_id = %s

                ORDER BY updated_at DESC, type, id
                LIMIT 3;
            """,
                (user_id, user_id),
            )

            return cursor.fetchall()
