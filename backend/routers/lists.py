from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from psycopg import Cursor
from psycopg.rows import DictRow

from auth import get_current_user_id
from database import get_connection
from permissions import require_owned_space
from schemas import (
    ResourceNameRequest,
    ItemReorderRequest,
    ListDetailResponse,
    ListItemCreateRequest,
    ListItemResponse,
    ListItemUpdate,
    ListResponse,
)

router = APIRouter(tags=["Lists"])

def lock_owned_list(cursor: Cursor[DictRow], list_id: UUID, user_id: UUID) -> None:
    cursor.execute("""
        SELECT l.id
        FROM public.lists as l
        JOIN public.spaces AS s ON l.space_id = s.id
        WHERE l.id = %s AND s.owner_id = %s
        FOR UPDATE OF l;
    """, (list_id, user_id))

    if cursor.fetchone() is None: 
        raise HTTPException(status_code=404, detail="List not found")


@router.get("/spaces/{space_id}/lists", response_model=list[ListResponse])
def get_space_lists(space_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            require_owned_space(cursor, space_id, user_id)

            cursor.execute("""
                SELECT id, space_id, name
                FROM public.lists
                WHERE space_id = %s
                ORDER BY created_at;
            """, (space_id,))

            return cursor.fetchall()


@router.post("/spaces/{space_id}/lists", response_model=ListResponse, status_code=201)
def create_space_list(space_id: UUID, data: ResourceNameRequest, user_id: UUID = Depends(get_current_user_id)):
    name = data.name

    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                INSERT INTO public.lists (space_id, name)
                SELECT id, %s
                FROM public.spaces
                WHERE id = %s AND owner_id = %s
                RETURNING id, space_id, name;
            """, (name, space_id, user_id))

            new_list = cursor.fetchone()

            if new_list is None:
                raise HTTPException(status_code=404, detail="Space not found")

            return new_list


@router.patch("/lists/{list_id}", response_model=ListResponse)
def rename_list(list_id: UUID, data: ResourceNameRequest, user_id: UUID = Depends(get_current_user_id)):
    name = data.name

    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                UPDATE public.lists AS l
                SET name = %s
                FROM public.spaces AS s
                WHERE l.id = %s
                    AND l.space_id = s.id
                    AND s.owner_id = %s
                RETURNING l.id, l.space_id, l.name;
            """, (name, list_id, user_id))

            updated_list = cursor.fetchone()

            if updated_list is None:
                raise HTTPException(status_code=404, detail="List not found")

            return updated_list


@router.delete("/lists/{list_id}", status_code=204)
def delete_list(list_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_owned_list(cursor, list_id, user_id)

            cursor.execute("""
                DELETE FROM public.list_items
                WHERE list_id = %s;
            """, (list_id,))
            
            cursor.execute("""
                DELETE FROM public.lists
                WHERE id = %s;
            """, (list_id,))


@router.get("/lists/{list_id}", response_model=ListDetailResponse)
def get_list_detail(list_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT l.id, l.space_id, l.name, s.name AS space_name
                FROM public.lists AS l
                JOIN public.spaces AS s ON l.space_id = s.id
                WHERE l.id = %s AND s.owner_id = %s;
            """, (list_id, user_id))

            list_record = cursor.fetchone()

            if list_record is None:
                raise HTTPException(status_code=404, detail="List not found")

            cursor.execute("""
                SELECT id, name, quantity, checked
                FROM public.list_items
                WHERE list_id = %s
                ORDER BY position, id;
            """, (list_id,))

            items = cursor.fetchall()

            return {**list_record, "items": items}


@router.post("/lists/{list_id}/items", response_model=ListItemResponse)
def create_list_item(list_id: UUID, data: ListItemCreateRequest, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_owned_list(cursor, list_id, user_id)

            cursor.execute("""
                INSERT INTO public.list_items
                    (list_id, name, quantity, position)
                VALUES (
                    %s, %s, %s,
                    (
                        SELECT COALESCE(MAX(position), -1) + 1
                        FROM public.list_items
                        WHERE list_id = %s
                    )
                )
                RETURNING id, name, quantity, checked;
            """, (list_id, data.name, data.quantity.strip(), list_id))

            return cursor.fetchone()


@router.patch("/lists/{list_id}/items/reorder", status_code=204)
def reorder_list_items(list_id: UUID, data: ItemReorderRequest, user_id: UUID = Depends(get_current_user_id)):
    if len(data.item_ids) != len(set(data.item_ids)):
        raise HTTPException(status_code=422, detail="Duplicate item IDs")

    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_owned_list(cursor, list_id, user_id)

            cursor.execute("""
                SELECT id
                FROM public.list_items
                WHERE list_id = %s;
            """, (list_id,))

            existing_ids = {row["id"] for row in cursor.fetchall()}

            if existing_ids != set(data.item_ids):
                raise HTTPException(status_code=409, detail="List items have changed. Refresh and try again.")

            cursor.execute("""
                UPDATE public.list_items AS item
                SET position = ordered.new_position - 1
                FROM unnest(%s::uuid[]) WITH ORDINALITY
                    AS ordered(id, new_position)
                WHERE item.id = ordered.id
                    AND item.list_id = %s;
            """, (data.item_ids, list_id)) 


@router.patch("/lists/{list_id}/items/uncheck-all", status_code=204)
def uncheck_all_items(list_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_owned_list(cursor, list_id, user_id)

            cursor.execute("""
                UPDATE public.list_items
                SET checked = false
                WHERE list_id = %s AND checked = true;
            """, (list_id,))


@router.patch("/lists/{list_id}/items/{item_id}", response_model=ListItemResponse)
def update_list_item(list_id: UUID, item_id: UUID, data: ListItemUpdate, user_id: UUID = Depends(get_current_user_id)):
    if data.name is None and data.quantity is None and data.checked is None:
        raise HTTPException(status_code=422, detail="No fields to update")

    name = data.name
    quantity = data.quantity.strip() if data.quantity is not None else None


    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                UPDATE public.list_items AS i
                SET name = COALESCE(%s, i.name),
                    quantity = COALESCE(%s, i.quantity),
                    checked = COALESCE(%s, i.checked)
                FROM public.lists AS l
                JOIN public.spaces AS s ON l.space_id = s.id
                WHERE i.id = %s
                    AND i.list_id = l.id
                    AND l.id = %s
                    AND s.owner_id = %s
                RETURNING i.id, i.name, i.quantity, i.checked;
            """, (name, quantity, data.checked, item_id, list_id, user_id))

            updated_item = cursor.fetchone()

            if updated_item is None:
                raise HTTPException(status_code=404, detail="Item not found")

            return updated_item


@router.delete("/lists/{list_id}/items/checked", response_model=list[UUID])
def delete_checked_items(list_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_owned_list(cursor, list_id, user_id)

            cursor.execute("""
                DELETE FROM public.list_items
                WHERE list_id = %s AND checked = true
                RETURNING id;
            """, (list_id,))

            return [row["id"] for row in cursor.fetchall()]


@router.delete("/lists/{list_id}/items/{item_id}", status_code=204)
def delete_list_item(list_id: UUID, item_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_owned_list(cursor, list_id, user_id)

            cursor.execute("""
                DELETE FROM public.list_items
                WHERE id =%s AND list_id = %s
                RETURNING id;
            """, (item_id, list_id))

            if cursor.fetchone() is None:
                raise HTTPException(status_code=404, detail="Item not found")
