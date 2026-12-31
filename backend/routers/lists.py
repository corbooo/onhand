from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from psycopg import sql

from core.auth import get_current_user_id
from core.database import get_connection
from core.permissions import SPACE_ACCESS_CONDITION, get_accessible_resource_space_id, lock_accessible_list, require_space_access
from schemas import (
    ItemReorderRequest,
    LinkedInventoryItem,
    ListDetailResponse,
    ListItemCreateRequest,
    ListItemResponse,
    ListItemsImportRequest,
    ListItemsTransferRequest,
    ListItemTransferRequest,
    ListItemUpdate,
    ResourceNameRequest,
    ResourceResponse,
)
from services.catalog import associate_item_match, rename_item
from services.items import create_list_entry
from services.reorder import reorder_collection
from services.resources import create_resource, delete_resource, rename_resource
from services.transfers import lock_linked_resources, transfer_list_item

router = APIRouter(tags=["Lists"])

ListItemSection = Literal["checked", "saved_for_later"]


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
def create_space_list(space_id: UUID, data: ResourceNameRequest, user_id: UUID = Depends(get_current_user_id)):
    return create_resource("list", space_id, user_id, data.name)


@router.patch("/lists/{list_id}", response_model=ResourceResponse)
def rename_list(list_id: UUID, data: ResourceNameRequest, user_id: UUID = Depends(get_current_user_id)):
    return rename_resource("list", list_id, user_id, data.name)


@router.delete("/lists/{list_id}", status_code=204)
def delete_list(list_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    delete_resource("list", list_id, user_id)


@router.get("/lists/{list_id}/inventory-items", response_model=list[LinkedInventoryItem])
def browse_inventory_items(list_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn, conn.cursor() as cursor:
        space_id = get_accessible_resource_space_id(cursor, "list", list_id, user_id)
        cursor.execute(
            """
            SELECT ii.id, i.id AS catalog_id, i.name, inv.name AS inventory_name,
                   f.name AS folder_name, ii.quantity, ii.unit,
                   EXISTS (
                       SELECT 1 FROM public.list_items AS li
                       JOIN public.items AS listed ON listed.id = li.item_id
                       WHERE li.list_id = rl.list_id AND lower(trim(listed.name)) = lower(trim(i.name))
                   ) AS already_listed
            FROM public.resource_links AS rl
            JOIN public.inventories AS inv ON inv.id = rl.inventory_id AND inv.space_id = rl.space_id
            JOIN public.inventory_items AS ii ON ii.inventory_id = inv.id AND ii.space_id = rl.space_id
            JOIN public.items AS i ON i.id = ii.item_id AND i.space_id = rl.space_id
            LEFT JOIN public.inventory_folders AS f ON f.id = ii.folder_id AND f.inventory_id = inv.id
            WHERE rl.list_id = %s AND rl.space_id = %s
            ORDER BY lower(i.name), lower(inv.name), ii.id;
            """,
            (list_id, space_id),
        )
        return cursor.fetchall()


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
                raise HTTPException(404, "List not found")

            cursor.execute(
                """
                SELECT li.id, i.name, li.quantity, li.unit, li.notes,
                    li.checked, li.saved_for_later
                FROM public.list_items AS li
                JOIN public.items AS i ON li.item_id = i.id
                WHERE li.list_id = %s
                ORDER BY li.position, li.id;
                """,
                (list_id,),
            )

            items = cursor.fetchall()

            cursor.execute(
                """
                SELECT i.id, i.space_id, i.name
                FROM public.resource_links AS rl
                JOIN public.inventories AS i ON i.id = rl.inventory_id
                WHERE rl.list_id = %s AND rl.space_id = %s
                ORDER BY i.created_at, i.id;
                """,
                (list_id, list_record["space_id"]),
            )

            return {**list_record, "items": items, "linked_inventories": cursor.fetchall()}


@router.post("/lists/{list_id}/items", response_model=ListItemResponse)
def create_list_item(list_id: UUID, data: ListItemCreateRequest, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn, conn.cursor() as cursor:
        space_id = lock_accessible_list(cursor, list_id, user_id)
        return create_list_entry(cursor, list_id, space_id, data)


@router.post("/lists/{list_id}/items/import", response_model=list[ListItemResponse], status_code=201)
def import_list_items(list_id: UUID, data: ListItemsImportRequest, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn, conn.cursor() as cursor:
        space_id = lock_accessible_list(cursor, list_id, user_id)
        entries = []

        for index, item in enumerate(data.items, start=1):
            try:
                entries.append(create_list_entry(cursor, list_id, space_id, item, checked=item.checked, saved_for_later=item.saved_for_later))
            except HTTPException as exc:
                raise HTTPException(exc.status_code, f"Item {index}: {exc.detail}") from exc

        return entries


@router.patch("/lists/{list_id}/items/reorder", status_code=204)
def reorder_list_items(list_id: UUID, data: ItemReorderRequest, user_id: UUID = Depends(get_current_user_id)):
    reorder_collection("list_items", list_id, user_id, data.item_ids)


@router.patch("/lists/{list_id}/items/{item_id}", response_model=ListItemResponse)
def update_list_item(list_id: UUID, item_id: UUID, data: ListItemUpdate, user_id: UUID = Depends(get_current_user_id)):
    changes = data.model_dump(exclude_unset=True)

    if not changes:
        raise HTTPException(422, "No fields to update")

    if "name" in changes and changes["name"] is None:
        raise HTTPException(422, "Name cannot be blank")

    for field in ("checked", "saved_for_later"):
        if field in changes and changes[field] is None:
            raise HTTPException(422, f"{field} cannot be null")

    if data.checked and data.saved_for_later:
        raise HTTPException(422, "An item cannot be both checked and saved")

    for field in ("unit", "notes"):
        if field in changes:
            changes[field] = (changes[field] or "").strip() or None

    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_accessible_list(cursor, list_id, user_id)

            cursor.execute(
                """
                SELECT li.id, li.item_id AS catalog_id,
                    i.name, li.quantity, li.unit, li.notes,
                    li.checked, li.saved_for_later
                FROM public.list_items AS li
                JOIN public.items AS i ON li.item_id = i.id
                WHERE li.id = %s AND li.list_id = %s
                FOR UPDATE OF li, i;
                """,
                (item_id, list_id),
            )

            current = cursor.fetchone()

            if current is None:
                raise HTTPException(404, "Item not found")

            current.update(changes)

            if "name" in changes:
                rename_item(cursor, current["catalog_id"], current["name"])

            if changes.get("checked"):
                current["saved_for_later"] = False

            if changes.get("saved_for_later"):
                current["checked"] = False

            cursor.execute(
                """
                UPDATE public.list_items
                SET quantity = %s,
                    unit = %s,
                    notes = %s,
                    checked = %s,
                    saved_for_later = %s
                WHERE id = %s AND list_id = %s
                RETURNING id, quantity, unit, notes,
                    checked, saved_for_later;
                """,
                (current["quantity"], current["unit"], current["notes"], current["checked"], current["saved_for_later"], item_id, list_id),
            )

            return {**cursor.fetchone(), "name": current["name"]}


@router.patch("/lists/{list_id}/items/sections/{section}", response_model=list[UUID])
def restore_section_items(list_id: UUID, section: ListItemSection, user_id: UUID = Depends(get_current_user_id)):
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
def delete_section_items(list_id: UUID, section: ListItemSection, user_id: UUID = Depends(get_current_user_id)):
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


@router.post("/lists/{list_id}/items/{item_id}/transfer", status_code=204)
def transfer_item_to_inventory(list_id: UUID, item_id: UUID, data: ListItemTransferRequest, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            space_id = lock_linked_resources(cursor, list_id, data.inventory_id, user_id)

            transfer_list_item(cursor, list_id, data.inventory_id, item_id, space_id)


@router.post("/lists/{list_id}/items/sections/checked/transfer", status_code=204)
def transfer_checked_items(list_id: UUID, data: ListItemsTransferRequest, user_id: UUID = Depends(get_current_user_id)):
    item_ids = set(data.item_ids)

    if len(data.item_ids) != len(item_ids):
        raise HTTPException(422, "Duplicate item IDs")

    matches = {match.list_item_id: match for match in data.matches}

    if len(matches) != len(data.matches):
        raise HTTPException(422, "Duplicate item matches")

    if len({match.inventory_item_id for match in data.matches}) != len(data.matches):
        raise HTTPException(422, "Duplicate inventory matches")

    if not matches.keys() <= item_ids:
        raise HTTPException(422, "Matches must belong to items being transferred")

    with get_connection() as conn:
        with conn.cursor() as cursor:
            space_id = lock_linked_resources(cursor, list_id, data.inventory_id, user_id, whole_space=bool(data.matches))
            errors: list[tuple[int, str]] = []

            for index, item_id in enumerate(data.item_ids, start=1):
                try:
                    with conn.transaction():
                        if match := matches.get(item_id):
                            associate_item_match(cursor, data.inventory_id, list_id, match)

                        transfer_list_item(cursor, list_id, data.inventory_id, item_id, space_id)
                except HTTPException as error:
                    if error.status_code not in (404, 409):
                        raise

                    message = f"Item {index}: {error.detail}" if error.status_code == 404 else str(error.detail)
                    errors.append((error.status_code, message))

            if errors:
                details = "\n".join(message for _, message in errors)
                raise HTTPException(errors[0][0], f"No items were transferred.\n\n{details}")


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
                raise HTTPException(404, "Item not found")
