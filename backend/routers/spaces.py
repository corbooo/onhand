from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from psycopg import sql

from auth import get_current_user_id
from database import get_connection
from invitations import generate_invitation_code, hash_invitation_code
from permissions import SPACE_ACCESS_CONDITION, require_shared_space_owner, require_space_access
from schemas import (
    RecentResourceResponse,
    ResourceNameRequest,
    SpaceInvitationResponse,
    SpaceInvitationSummary,
    SpaceJoinRequest,
    SpaceMemberResponse,
    SpaceResourceResponse,
    SpaceResponse,
)

router = APIRouter(tags=["Spaces"])


@router.get("/spaces", response_model=list[SpaceResponse])
def get_spaces(user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                sql.SQL(
                    """
                    SELECT s.id, s.name, s.is_personal,
                        (s.owner_id = %s) AS is_owner
                    FROM public.spaces AS s
                    WHERE {access}
                    ORDER BY s.is_personal DESC, s.created_at;
                    """
                ).format(access=SPACE_ACCESS_CONDITION),
                (user_id, user_id),
            )

            return cursor.fetchall()


@router.post("/spaces", response_model=SpaceResponse, status_code=201)
def create_space(
    data: ResourceNameRequest,
    user_id: UUID = Depends(get_current_user_id),
):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO public.spaces (name, owner_id, is_personal)
                VALUES (%s, %s, false)
                RETURNING id, name, is_personal, true AS is_owner;
                """,
                (data.name, user_id),
            )

            return cursor.fetchone()


@router.patch("/spaces/{space_id}", response_model=SpaceResponse)
def rename_space(
    space_id: UUID,
    data: ResourceNameRequest,
    user_id: UUID = Depends(get_current_user_id),
):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                UPDATE public.spaces
                SET name = %s
                WHERE id = %s
                    AND owner_id = %s
                    AND NOT is_personal
                RETURNING id, name, is_personal, true AS is_owner;
                """,
                (data.name, space_id, user_id),
            )

            space = cursor.fetchone()

            if space is None:
                raise HTTPException(
                    status_code=404,
                    detail="Shared space not found",
                )

            return space


@router.delete("/spaces/{space_id}", status_code=204)
def delete_space(
    space_id: UUID,
    user_id: UUID = Depends(get_current_user_id),
):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                DELETE FROM public.spaces
                WHERE id = %s
                    AND owner_id = %s
                    AND NOT is_personal
                RETURNING id;
                """,
                (space_id, user_id),
            )

            if cursor.fetchone() is None:
                raise HTTPException(
                    status_code=404,
                    detail="Shared space not found",
                )


@router.post(
    "/spaces/{space_id}/invitations",
    response_model=SpaceInvitationResponse,
    status_code=201,
)
def create_space_invitation(
    space_id: UUID,
    user_id: UUID = Depends(get_current_user_id),
):
    code = generate_invitation_code()
    code_hash = hash_invitation_code(code)

    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO public.space_invitations (space_id, code_hash)
                SELECT s.id, %s
                FROM public.spaces AS s
                WHERE s.id = %s
                    AND owner_id = %s
                    AND NOT s.is_personal
                RETURNING id, created_at, expires_at;
                """,
                (code_hash, space_id, user_id),
            )

            invitation = cursor.fetchone()

            if invitation is None:
                raise HTTPException(
                    status_code=404,
                    detail="Shared space not found",
                )

            return {**invitation, "code": code}


@router.post("/spaces/join", response_model=SpaceResponse)
def join_space(
    data: SpaceJoinRequest,
    user_id: UUID = Depends(get_current_user_id),
):
    try:
        code_hash = hash_invitation_code(data.code)
    except ValueError:
        raise HTTPException(
            status_code=422,
            detail="Invalid invitation code",
        )

    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                UPDATE public.space_invitations AS i
                SET redeemed_at = clock_timestamp()
                FROM public.spaces AS s
                WHERE i.space_id = s.id
                    AND i.code_hash = %s
                    AND i.redeemed_at IS NULL
                    AND i.revoked_at IS NULL
                    AND i.expires_at > clock_timestamp()
                    AND NOT s.is_personal
                RETURNING s.id, s.name, s.is_personal, s.owner_id;
                """,
                (code_hash,),
            )

            space = cursor.fetchone()

            if space is None:
                raise HTTPException(
                    status_code=404,
                    detail="Invitation is invalid or expired",
                )

            if space["owner_id"] == user_id:
                raise HTTPException(
                    status_code=409,
                    detail="You already own this space",
                )

            cursor.execute(
                """
                INSERT INTO public.space_members (space_id, user_id)
                VALUES (%s, %s)
                ON CONFLICT (space_id, user_id) DO NOTHING
                RETURNING user_id;
                """,
                (space["id"], user_id),
            )

            if cursor.fetchone() is None:
                raise HTTPException(
                    status_code=409,
                    detail="You are already a member of this space",
                )

            return {**space, "is_owner": False}


@router.get(
    "/spaces/{space_id}/invitations",
    response_model=list[SpaceInvitationSummary],
)
def get_space_invitations(
    space_id: UUID,
    user_id: UUID = Depends(get_current_user_id),
):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            require_shared_space_owner(cursor, space_id, user_id)

            cursor.execute(
                """
                SELECT id, created_at, expires_at
                FROM public.space_invitations
                WHERE space_id = %s
                    AND redeemed_at IS NULL
                    AND revoked_at IS NULL
                    AND expires_at > clock_timestamp()
                ORDER BY created_at DESC;
                """,
                (space_id,),
            )

            return cursor.fetchall()


@router.delete(
    "/spaces/{space_id}/invitations/{invitation_id}",
    status_code=204,
)
def revoke_space_invitation(
    space_id: UUID,
    invitation_id: UUID,
    user_id: UUID = Depends(get_current_user_id),
):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                UPDATE public.space_invitations as i
                SET revoked_at = clock_timestamp()
                FROM public.spaces AS s
                WHERE i.space_id = s.id
                    AND i.id = %s
                    AND s.id = %s
                    AND s.owner_id = %s
                    AND NOT s.is_personal
                    AND i.redeemed_at IS NULL
                    AND i.revoked_at IS NULL
                    AND i.expires_at > clock_timestamp()
                RETURNING i.id;
                """,
                (invitation_id, space_id, user_id),
            )

            if cursor.fetchone() is None:
                raise HTTPException(
                    status_code=404,
                    detail="Active invitation not found",
                )


@router.get(
    "/spaces/{space_id}/members",
    response_model=list[SpaceMemberResponse],
)
def get_space_members(
    space_id: UUID,
    user_id: UUID = Depends(get_current_user_id),
):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                sql.SQL(
                    """
                    WITH accessible_space AS (
                        SELECT s.id, s.owner_id
                        FROM public.spaces AS s
                        WHERE s.id = %s
                            AND NOT s.is_personal
                            AND {access}
                    ),
                    members AS (
                        SELECT owner_id AS user_id, true AS is_owner
                        FROM accessible_space

                        UNION ALL

                        SELECT m.user_id, false AS is_owner
                        FROM public.space_members AS m
                        JOIN accessible_space AS s ON m.space_id = s.id
                    )
                    SELECT m.user_id, m.is_owner,
                        COALESCE(
                            NULLIF(TRIM(u.raw_user_meta_data ->> 'full_name'), ''),
                            NULLIF(TRIM(u.raw_user_meta_data ->> 'name'), ''),
                            NULLIF(SPLIT_PART(u.email, '@', 1), ''),
                            'Member'
                        ) AS display_name
                    FROM members AS m
                    JOIN auth.users AS u ON u.id = m.user_id
                    ORDER BY m.is_owner DESC, display_name, m.user_id;
                    """
                ).format(access=SPACE_ACCESS_CONDITION),
                (space_id, user_id),
            )

            members = cursor.fetchall()

            if not members:
                raise HTTPException(
                    status_code=404,
                    detail="Shared space not found",
                )

            return members


@router.delete(
    "/spaces/{space_id}/members/{member_id}",
    status_code=204,
)
def remove_space_member(
    space_id: UUID,
    member_id: UUID,
    user_id: UUID = Depends(get_current_user_id),
):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                DELETE FROM public.space_members AS m
                USING public.spaces AS s
                WHERE m.space_id = s.id
                    AND s.id = %s
                    AND m.user_id = %s
                    AND NOT s.is_personal
                    AND m.user_id <> s.owner_id
                    AND (
                        s.owner_id = %s
                        OR m.user_id = %s
                    )
                RETURNING m.user_id;
                """,
                (space_id, member_id, user_id, user_id),
            )

            if cursor.fetchone() is None:
                raise HTTPException(status_code=404, detail="Space member not found")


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
            require_space_access(cursor, space_id, user_id)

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
                sql.SQL(
                    """
                    SELECT l.id, l.space_id, l.name,
                        'list' AS type, l.updated_at
                    FROM public.lists AS l
                    JOIN public.spaces AS s ON l.space_id = s.id
                    WHERE {access}

                    UNION ALL

                    SELECT i.id, i.space_id, i.name,
                        'inventory' AS type, i.updated_at
                    FROM public.inventories AS i
                    JOIN public.spaces AS s ON i.space_id = s.id
                    WHERE {access}

                    ORDER BY updated_at DESC, type, id
                    LIMIT 3;
                    """
                ).format(access=SPACE_ACCESS_CONDITION),
                (user_id, user_id),
            )

            return cursor.fetchall()
