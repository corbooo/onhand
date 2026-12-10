from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from psycopg import sql

from auth import get_current_user_id
from database import get_connection
from permissions import SPACE_ACCESS_CONDITION, lock_accessible_list, require_space_access
from reorder import reorder_collection
from resources import create_resource, delete_resource, rename_resource
from schemas import (
    ItemReorderRequest,
    ListDetailResponse,
    ListItemCreateRequest,
    ListItemResponse,
    ListItemUpdate,
    ResourceNameRequest,
    ResourceResponse,
)

router = APIRouter(tags=["Lists"])

ListItemSection = Literal["checked", "saved_for_later"]


def format_legacy_quantity(quantity, unit, notes) -> str:
    parts = []

    if quantity is not None:
        parts.append(
            format(quantity, "f").rstrip("0").rstrip(".") if "." in format(quantity, "f") else format(quantity, "f")
        )

    if unit:
        parts.append(unit)

    return " ".join(parts) or notes or ""


@router.get("/spaces/{space_id}/lists", response_model=list[ResourceResponse])
def get_space_lists(space_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            require_space_access(cursor, space_id, user_id)

            cursor.execute(
                """
                SELECT id, space_id, name
                FROM public.lists
                WHERE space_id = %s
                ORDER BY created_at;
            """,
                (space_id,),
            )

            return cursor.fetchall()


@router.post("/spaces/{space_id}/lists", response_model=ResourceResponse, status_code=201)
def create_space_list(
    space_id: UUID,
    data: ResourceNameRequest,
    user_id: UUID = Depends(get_current_user_id),
):
    return create_resource("list", space_id, user_id, data.name)


@router.patch("/lists/{list_id}", response_model=ResourceResponse)
def rename_list(
    list_id: UUID,
    data: ResourceNameRequest,
    user_id: UUID = Depends(get_current_user_id),
):
    return rename_resource("list", list_id, user_id, data.name)


@router.delete("/lists/{list_id}", status_code=204)
def delete_list(list_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    delete_resource("list", list_id, user_id)


@router.get("/lists/{list_id}", response_model=ListDetailResponse)
def get_list_detail(list_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                sql.SQL(
                    """
                    SELECT l.id, l.space_id, l.name, s.name AS space_name
                    FROM public.lists AS l
                    JOIN public.spaces AS s ON l.space_id = s.id
                    WHERE l.id = %s AND {access};
                    """
                ).format(access=SPACE_ACCESS_CONDITION),
                (list_id, user_id),
            )

            list_record = cursor.fetchone()

            if list_record is None:
                raise HTTPException(status_code=404, detail="List not found")

            cursor.execute(
                """
                SELECT id, name, quantity, quantity_value,
                    unit, notes, checked, saved_for_later
                FROM public.list_items
                WHERE list_id = %s
                ORDER BY position, id;
            """,
                (list_id,),
            )

            items = cursor.fetchall()

            cursor.execute(
                """
                SELECT id, space_id, name
                FROM public.inventories
                WHERE linked_list_id = %s AND space_id = %s
                ORDER BY created_at, id;
                """,
                (list_id, list_record["space_id"]),
            )

            return {
                **list_record,
                "items": items,
                "linked_inventories": cursor.fetchall(),
            }


@router.post("/lists/{list_id}/items", response_model=ListItemResponse)
def create_list_item(
    list_id: UUID,
    data: ListItemCreateRequest,
    user_id: UUID = Depends(get_current_user_id),
):
    unit = (data.unit or "").strip() or None
    notes = (data.notes or "").strip() or None

    structured = bool(data.model_fields_set & {"quantity_value", "unit", "notes"})

    if structured:
        quantity = format_legacy_quantity(data.quantity_value, unit, notes)
    else:
        quantity = data.quantity.strip()
        notes = quantity or None

    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_accessible_list(cursor, list_id, user_id)

            cursor.execute(
                """
                INSERT INTO public.list_items (
                    list_id, name, quantity, quantity_value,
                    unit, notes, position
                )
                VALUES (
                    %s, %s, %s, %s, %s, %s,
                    (
                        SELECT COALESCE(MAX(position), -1) + 1
                        FROM public.list_items
                        WHERE list_id = %s
                    )
                )
                RETURNING id, name, quantity, quantity_value,
                    unit, notes, checked, saved_for_later;
                """,
                (
                    list_id,
                    data.name,
                    quantity,
                    data.quantity_value,
                    unit,
                    notes,
                    list_id,
                ),
            )

            return cursor.fetchone()


@router.patch("/lists/{list_id}/items/reorder", status_code=204)
def reorder_list_items(
    list_id: UUID,
    data: ItemReorderRequest,
    user_id: UUID = Depends(get_current_user_id),
):
    reorder_collection("list_items", list_id, user_id, data.item_ids)


@router.patch("/lists/{list_id}/items/{item_id}", response_model=ListItemResponse)
def update_list_item(
    list_id: UUID,
    item_id: UUID,
    data: ListItemUpdate,
    user_id: UUID = Depends(get_current_user_id),
):
    changes = data.model_dump(exclude_unset=True)

    if not changes:
        raise HTTPException(status_code=422, detail="No fields to update")

    if data.checked and data.saved_for_later:
        raise HTTPException(
            status_code=422,
            detail="An item cannot be both checked and saved",
        )

    for field in ("name", "quantity", "checked", "saved_for_later"):
        if field in changes and changes[field] is None:
            del changes[field]

    if not changes:
        raise HTTPException(status_code=422, detail="No fields to update")

    for field in ("unit", "notes"):
        if field in changes:
            changes[field] = (changes[field] or "").strip() or None

    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_accessible_list(cursor, list_id, user_id)

            cursor.execute(
                """
                SELECT id, name, quantity, quantity_value,
                    unit, notes, checked, saved_for_later
                FROM public.list_items
                WHERE id = %s AND list_id = %s
                FOR UPDATE;
                """,
                (item_id, list_id),
            )

            current = cursor.fetchone()

            if current is None:
                raise HTTPException(status_code=404, detail="Item not found")

            structured = bool(changes.keys() & {"quantity_value", "unit", "notes"})

            legacy_quantity = changes.pop("quantity", None)

            current.update(changes)

            if structured:
                current["quantity"] = format_legacy_quantity(
                    current["quantity_value"],
                    current["unit"],
                    current["notes"],
                )

            elif legacy_quantity is not None:
                legacy_quantity = legacy_quantity.strip()

                if legacy_quantity != current["quantity"]:
                    current["quantity"] = legacy_quantity

                    if current["quantity_value"] is None and current["unit"] is None:
                        current["notes"] = legacy_quantity or None

            if changes.get("checked"):
                current["saved_for_later"] = False

            if changes.get("saved_for_later"):
                current["checked"] = False

            cursor.execute(
                """
                UPDATE public.list_items
                SET name = %s,
                    quantity = %s,
                    quantity_value = %s,
                    unit = %s,
                    notes = %s,
                    checked = %s,
                    saved_for_later = %s
                WHERE id = %s AND list_id = %s
                RETURNING id, name, quantity, quantity_value,
                    unit, notes, checked, saved_for_later;
                """,
                (
                    current["name"],
                    current["quantity"],
                    current["quantity_value"],
                    current["unit"],
                    current["notes"],
                    current["checked"],
                    current["saved_for_later"],
                    item_id,
                    list_id,
                ),
            )

            return cursor.fetchone()


@router.patch("/lists/{list_id}/items/sections/{section}", response_model=list[UUID])
def restore_section_items(
    list_id: UUID,
    section: ListItemSection,
    user_id: UUID = Depends(get_current_user_id),
):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_accessible_list(cursor, list_id, user_id)

            cursor.execute(
                """
                UPDATE public.list_items
                SET checked = false,
                    saved_for_later = false
                WHERE list_id = %s
                    AND CASE WHEN %s = 'checked' THEN checked
                        ELSE saved_for_later END
                RETURNING id;
            """,
                (list_id, section),
            )

            return [row["id"] for row in cursor.fetchall()]


@router.delete("/lists/{list_id}/items/sections/{section}", response_model=list[UUID])
def delete_section_items(
    list_id: UUID,
    section: ListItemSection,
    user_id: UUID = Depends(get_current_user_id),
):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_accessible_list(cursor, list_id, user_id)

            cursor.execute(
                """
                DELETE FROM public.list_items
                WHERE list_id = %s
                    AND CASE WHEN %s = 'checked' THEN checked
                        ELSE saved_for_later END
                RETURNING id;
            """,
                (list_id, section),
            )

            return [row["id"] for row in cursor.fetchall()]


@router.delete("/lists/{list_id}/items/checked", response_model=list[UUID])
def delete_checked_items(list_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    return delete_section_items(list_id, "checked", user_id)


@router.delete("/lists/{list_id}/items/{item_id}", status_code=204)
def delete_list_item(list_id: UUID, item_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_accessible_list(cursor, list_id, user_id)

            cursor.execute(
                """
                DELETE FROM public.list_items
                WHERE id = %s AND list_id = %s
                RETURNING id;
            """,
                (item_id, list_id),
            )

            if cursor.fetchone() is None:
                raise HTTPException(status_code=404, detail="Item not found")
