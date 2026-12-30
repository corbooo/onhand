from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from psycopg import Cursor, sql
from psycopg.rows import DictRow

from core.auth import get_current_user_id
from core.database import get_connection
from core.permissions import SPACE_ACCESS_CONDITION, lock_accessible_inventory, require_space_access
from schemas import (
    FolderReorderRequest,
    InventoryDetailResponse,
    InventoryFolderResponse,
    InventoryItemCreateRequest,
    InventoryItemResponse,
    InventoryItemRestockRequest,
    InventoryItemsMoveRequest,
    InventoryItemsRequest,
    InventoryItemUpdate,
    ItemMatch,
    ItemReorderRequest,
    ListItemResponse,
    ResourceNameRequest,
    ResourceResponse,
)
from services.catalog import associate_item_match, find_item_matches, rename_item, resolve_item_for_creation
from services.items import insert_inventory_entry
from services.reorder import reorder_collection
from services.resources import create_resource, delete_resource, rename_resource, set_resource_link
from services.transfers import lock_linked_resources, restock_inventory_item

router = APIRouter(tags=["Inventories"])


def validate_inventory_folder(cursor: Cursor[DictRow], inventory_id: UUID, folder_id: UUID | None) -> None:
    if folder_id is None:
        return

    cursor.execute(
        """
        SELECT id
        FROM public.inventory_folders
        WHERE id = %s AND inventory_id = %s;
        """,
        (folder_id, inventory_id),
    )

    if cursor.fetchone() is None:
        raise HTTPException(422, "Folder must belong to the same Inventory")


@router.get("/spaces/{space_id}/inventories", response_model=list[ResourceResponse])
def get_space_inventories(space_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            require_space_access(cursor, space_id, user_id)

            cursor.execute(
                """
                SELECT id, space_id, name
                FROM public.inventories
                WHERE space_id = %s
                ORDER BY created_at, id;
            """,
                (space_id,),
            )

            return cursor.fetchall()


@router.post("/spaces/{space_id}/inventories", response_model=ResourceResponse, status_code=201)
def create_space_inventory(space_id: UUID, data: ResourceNameRequest, user_id: UUID = Depends(get_current_user_id)):
    return create_resource("inventory", space_id, user_id, data.name)


@router.patch("/inventories/{inventory_id}", response_model=ResourceResponse)
def rename_inventory(inventory_id: UUID, data: ResourceNameRequest, user_id: UUID = Depends(get_current_user_id)):
    return rename_resource("inventory", inventory_id, user_id, data.name)


@router.delete("/inventories/{inventory_id}", status_code=204)
def delete_inventory(inventory_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    delete_resource("inventory", inventory_id, user_id)


@router.get("/inventories/{inventory_id}", response_model=InventoryDetailResponse)
def get_inventory_detail(inventory_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                sql.SQL(
                    """
                    SELECT i.id, i.space_id, i.name,
                        s.name AS space_name
                    FROM public.inventories AS i
                    JOIN public.spaces AS s ON i.space_id = s.id
                    WHERE i.id = %s AND {access};
                    """
                ).format(access=SPACE_ACCESS_CONDITION),
                (inventory_id, user_id),
            )

            inventory = cursor.fetchone()

            if inventory is None:
                raise HTTPException(404, "Inventory not found")

            cursor.execute(
                """
                SELECT ii.id, i.name, ii.quantity, ii.unit, ii.notes,
                    ii.low_stock_threshold, ii.folder_id
                FROM public.inventory_items AS ii
                JOIN public.items AS i ON ii.item_id = i.id
                WHERE ii.inventory_id = %s
                ORDER BY ii.position, ii.created_at, ii.id;
                """,
                (inventory_id,),
            )

            items = cursor.fetchall()

            cursor.execute(
                """
                SELECT id, name
                FROM public.inventory_folders
                WHERE inventory_id = %s
                ORDER BY position, id;
                """,
                (inventory_id,),
            )

            folders = cursor.fetchall()

            cursor.execute(
                """
                SELECT l.id, l.space_id, l.name
                FROM public.resource_links AS rl
                JOIN public.lists AS l ON l.id = rl.list_id
                WHERE rl.inventory_id = %s
                ORDER BY l.created_at, l.id;
                """,
                (inventory_id,),
            )

            return {**inventory, "folders": folders, "items": items, "linked_lists": cursor.fetchall()}


@router.post("/inventories/{inventory_id}/lists/{list_id}", status_code=204)
def link_list(inventory_id: UUID, list_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    set_resource_link(list_id, inventory_id, user_id, linked=True)


@router.delete("/inventories/{inventory_id}/lists/{list_id}", status_code=204)
def unlink_list(inventory_id: UUID, list_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    set_resource_link(list_id, inventory_id, user_id, linked=False)


@router.get("/inventories/{inventory_id}/lists/{list_id}/item-matches", response_model=list[ItemMatch])
def get_inventory_item_matches(inventory_id: UUID, list_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_linked_resources(cursor, list_id, inventory_id, user_id)
            return find_item_matches(cursor, inventory_id, list_id)


@router.post("/inventories/{inventory_id}/lists/{list_id}/item-matches", status_code=204)
def confirm_item_match(inventory_id: UUID, list_id: UUID, data: ItemMatch, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_linked_resources(cursor, list_id, inventory_id, user_id, whole_space=True)
            associate_item_match(cursor, inventory_id, list_id, data)


@router.post("/inventories/{inventory_id}/folders", response_model=InventoryFolderResponse, status_code=201)
def create_inventory_folder(inventory_id: UUID, data: ResourceNameRequest, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_accessible_inventory(cursor, inventory_id, user_id)

            cursor.execute(
                """
                INSERT INTO public.inventory_folders
                    (inventory_id, name, position)
                VALUES (
                    %s, %s,
                    (
                        SELECT COALESCE(MAX(position), -1) + 1
                        FROM public.inventory_folders
                        WHERE inventory_id = %s
                    )
                )
                RETURNING id, name;
                """,
                (inventory_id, data.name, inventory_id),
            )

            return cursor.fetchone()


@router.patch("/inventories/{inventory_id}/folders/reorder", status_code=204)
def reorder_inventory_folders(inventory_id: UUID, data: FolderReorderRequest, user_id: UUID = Depends(get_current_user_id)):
    reorder_collection("inventory_folders", inventory_id, user_id, data.folder_ids)


@router.patch("/inventories/{inventory_id}/folders/{folder_id}", response_model=InventoryFolderResponse)
def rename_inventory_folder(inventory_id: UUID, folder_id: UUID, data: ResourceNameRequest, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_accessible_inventory(cursor, inventory_id, user_id)

            cursor.execute(
                """
                UPDATE public.inventory_folders
                SET name = %s
                WHERE id = %s AND inventory_id = %s
                RETURNING id, name;
                """,
                (data.name, folder_id, inventory_id),
            )

            folder = cursor.fetchone()

            if folder is None:
                raise HTTPException(404, "Folder not found")

            return folder


@router.delete("/inventories/{inventory_id}/folders/{folder_id}", status_code=204)
def delete_inventory_folder(inventory_id: UUID, folder_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_accessible_inventory(cursor, inventory_id, user_id)

            cursor.execute(
                """
                DELETE FROM public.inventory_folders
                WHERE id = %s AND inventory_id = %s
                RETURNING id;
                """,
                (folder_id, inventory_id),
            )

            if cursor.fetchone() is None:
                raise HTTPException(404, "Folder not found")


def validate_low_stock_threshold(quantity: float | None, threshold: float | None) -> None:
    if threshold is not None and quantity is None:
        raise HTTPException(422, "A low-stock threshold requires a quantity")


@router.post("/inventories/{inventory_id}/items", response_model=InventoryItemResponse, status_code=201)
def create_inventory_item(inventory_id: UUID, data: InventoryItemCreateRequest, user_id: UUID = Depends(get_current_user_id)):
    unit = (data.unit or "").strip() or None
    notes = (data.notes or "").strip() or None

    validate_low_stock_threshold(data.quantity, data.low_stock_threshold)

    with get_connection() as conn:
        with conn.cursor() as cursor:
            space_id = lock_accessible_inventory(cursor, inventory_id, user_id)
            validate_inventory_folder(cursor, inventory_id, data.folder_id)

            item_id = resolve_item_for_creation(cursor, "inventory", inventory_id, space_id=space_id, name=data.name, catalog_id=data.catalog_id)

            entry = insert_inventory_entry(
                cursor,
                inventory_id,
                space_id,
                item_id,
                quantity=data.quantity,
                unit=unit,
                notes=notes,
                low_stock_threshold=data.low_stock_threshold,
                folder_id=data.folder_id,
            )

            return {**entry, "name": data.name}


@router.patch("/inventories/{inventory_id}/items/reorder", status_code=204)
def reorder_inventory_items(inventory_id: UUID, data: ItemReorderRequest, user_id: UUID = Depends(get_current_user_id)):
    reorder_collection("inventory_items", inventory_id, user_id, data.item_ids)


@router.patch("/inventories/{inventory_id}/items/bulk-move", status_code=204)
def move_inventory_items(inventory_id: UUID, data: InventoryItemsMoveRequest, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_accessible_inventory(cursor, inventory_id, user_id)
            validate_inventory_folder(cursor, inventory_id, data.folder_id)

            cursor.execute(
                """
                UPDATE public.inventory_items
                SET folder_id = %s
                WHERE inventory_id = %s
                    AND id = ANY(%s::uuid[]);
                """,
                (data.folder_id, inventory_id, data.item_ids),
            )

            if cursor.rowcount != len(data.item_ids):
                raise HTTPException(409, "Selected items have changed. Refresh and try again.")


@router.post("/inventories/{inventory_id}/items/bulk-delete", status_code=204)
def delete_inventory_items(inventory_id: UUID, data: InventoryItemsRequest, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_accessible_inventory(cursor, inventory_id, user_id)

            cursor.execute(
                """
                DELETE FROM public.inventory_items
                WHERE inventory_id = %s
                    AND id = ANY(%s::uuid[]);
                """,
                (inventory_id, data.item_ids),
            )

            if cursor.rowcount != len(data.item_ids):
                raise HTTPException(409, "Selected items have changed. Refresh and try again.")


@router.patch("/inventories/{inventory_id}/items/{item_id}", response_model=InventoryItemResponse)
def update_inventory_item(inventory_id: UUID, item_id: UUID, data: InventoryItemUpdate, user_id: UUID = Depends(get_current_user_id)):
    changes = data.model_dump(exclude_unset=True)

    if not changes:
        raise HTTPException(422, "No fields to update")

    if "name" in changes and changes["name"] is None:
        raise HTTPException(422, "Name cannot be blank")

    for field in ("unit", "notes"):
        if field in changes:
            changes[field] = (changes[field] or "").strip() or None

    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_accessible_inventory(cursor, inventory_id, user_id)

            if "folder_id" in changes:
                validate_inventory_folder(cursor, inventory_id, changes["folder_id"])

            cursor.execute(
                """
                SELECT ii.id, ii.item_id AS catalog_id,
                    i.name, ii.quantity, ii.unit, ii.notes,
                    ii.low_stock_threshold, ii.folder_id
                FROM public.inventory_items AS ii
                JOIN public.items AS i ON ii.item_id = i.id
                WHERE ii.id = %s AND ii.inventory_id = %s
                FOR UPDATE OF ii, i;
                """,
                (item_id, inventory_id),
            )

            current = cursor.fetchone()

            if current is None:
                raise HTTPException(404, "Item not found")

            current.update(changes)

            if "name" in changes:
                rename_item(cursor, current["catalog_id"], current["name"])

            validate_low_stock_threshold(current["quantity"], current["low_stock_threshold"])

            cursor.execute(
                """
                UPDATE public.inventory_items
                SET quantity = %s,
                    unit = %s,
                    notes = %s,
                    low_stock_threshold = %s,
                    folder_id = %s
                WHERE id = %s AND inventory_id = %s
                RETURNING id, quantity, unit, notes,
                    low_stock_threshold, folder_id;
                """,
                (current["quantity"], current["unit"], current["notes"], current["low_stock_threshold"], current["folder_id"], item_id, inventory_id),
            )

            return {**cursor.fetchone(), "name": current["name"]}


@router.post("/inventories/{inventory_id}/items/{item_id}/restock", response_model=ListItemResponse, status_code=201)
def restock_item(inventory_id: UUID, item_id: UUID, data: InventoryItemRestockRequest, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            space_id = lock_linked_resources(cursor, data.list_id, inventory_id, user_id)

            return restock_inventory_item(cursor, inventory_id, data.list_id, item_id, space_id, data.quantity)


@router.delete("/inventories/{inventory_id}/items/{item_id}", status_code=204)
def delete_inventory_item(inventory_id: UUID, item_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_accessible_inventory(cursor, inventory_id, user_id)

            cursor.execute(
                """
                DELETE FROM public.inventory_items
                WHERE id = %s AND inventory_id = %s
                RETURNING id;
            """,
                (item_id, inventory_id),
            )

            if cursor.fetchone() is None:
                raise HTTPException(404, "Item not found")
