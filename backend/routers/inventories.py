from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from psycopg import Cursor, sql
from psycopg.rows import DictRow

from core.auth import get_current_user_id
from core.database import get_connection
from core.permissions import (
    SPACE_ACCESS_CONDITION,
    lock_accessible_inventory,
    lock_accessible_list,
    require_space_access,
)
from schemas import (
    FolderReorderRequest,
    InventoryDetailResponse,
    InventoryFolderResponse,
    InventoryItemCreateRequest,
    InventoryItemResponse,
    InventoryItemRestockRequest,
    InventoryItemUpdate,
    InventoryLinkUpdate,
    ItemMatch,
    ItemReorderRequest,
    ListItemResponse,
    ResourceNameRequest,
    ResourceResponse,
)
from services.items import (
    associate_item_match,
    detach_inventory_catalog,
    find_item_matches,
    insert_inventory_entry,
    rename_item,
    resolve_item_for_creation,
)
from services.reorder import reorder_collection
from services.resources import create_resource, delete_resource, rename_resource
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
def create_space_inventory(
    space_id: UUID,
    data: ResourceNameRequest,
    user_id: UUID = Depends(get_current_user_id),
):
    return create_resource("inventory", space_id, user_id, data.name)


@router.patch("/inventories/{inventory_id}", response_model=ResourceResponse)
def rename_inventory(
    inventory_id: UUID,
    data: ResourceNameRequest,
    user_id: UUID = Depends(get_current_user_id),
):
    return rename_resource("inventory", inventory_id, user_id, data.name)


@router.delete("/inventories/{inventory_id}", status_code=204)
def delete_inventory(
    inventory_id: UUID,
    user_id: UUID = Depends(get_current_user_id),
):
    delete_resource("inventory", inventory_id, user_id)


@router.get("/inventories/{inventory_id}", response_model=InventoryDetailResponse)
def get_inventory_detail(inventory_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                sql.SQL(
                    """
                    SELECT i.id, i.space_id, i.name, i.linked_list_id,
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

            return {
                **inventory,
                "folders": cursor.fetchall(),
                "items": items,
            }


@router.patch("/inventories/{inventory_id}/linked-list", response_model=InventoryLinkUpdate)
def set_linked_inventory(
    inventory_id: UUID,
    data: InventoryLinkUpdate,
    user_id: UUID = Depends(get_current_user_id),
):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            previous_list_id = get_linked_list_id(cursor, inventory_id, user_id)

            new_list_id = data.linked_list_id

            list_ids = {list_id for list_id in (previous_list_id, new_list_id) if list_id is not None}

            list_spaces = {}

            for list_id in sorted(list_ids):
                list_spaces[list_id] = lock_accessible_list(cursor, list_id, user_id)

            space_id = lock_accessible_inventory(cursor, inventory_id, user_id)

            if get_linked_list_id(cursor, inventory_id, user_id) != previous_list_id:
                raise HTTPException(409, "Linked list has changed")

            if new_list_id is not None and list_spaces[new_list_id] != space_id:
                raise HTTPException(422, "List must belong to the same Space")

            if previous_list_id == new_list_id:
                return {"linked_list_id": previous_list_id}

            detach_inventory_catalog(cursor, inventory_id, space_id)

            cursor.execute(
                """
                UPDATE public.inventories
                SET linked_list_id = %s
                WHERE id = %s
                RETURNING linked_list_id;
                """,
                (new_list_id, inventory_id),
            )

            return cursor.fetchone()


def get_linked_list_id(
    cursor: Cursor[DictRow],
    inventory_id: UUID,
    user_id: UUID,
) -> UUID | None:
    cursor.execute(
        sql.SQL(
            """
            SELECT i.linked_list_id
            FROM public.inventories AS i
            JOIN public.spaces AS s ON i.space_id = s.id
            WHERE i.id = %s AND {access}
            """
        ).format(access=SPACE_ACCESS_CONDITION),
        (inventory_id, user_id),
    )

    inventory = cursor.fetchone()

    if inventory is None:
        raise HTTPException(404, "Inventory not found")

    return inventory["linked_list_id"]


@router.get(
    "/inventories/{inventory_id}/item-matches",
    response_model=list[ItemMatch],
)
def get_inventory_item_matches(
    inventory_id: UUID,
    user_id: UUID = Depends(get_current_user_id),
):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            list_id = get_linked_list_id(cursor, inventory_id, user_id)

            if list_id is None:
                return []

            return find_item_matches(cursor, inventory_id, list_id)


@router.post(
    "/inventories/{inventory_id}/item-matches",
    status_code=204,
)
def confirm_item_match(
    inventory_id: UUID,
    data: ItemMatch,
    user_id: UUID = Depends(get_current_user_id),
):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            list_id = get_linked_list_id(cursor, inventory_id, user_id)

            if list_id is None:
                raise HTTPException(409, "Inventory is not linked to a list")

            lock_accessible_list(cursor, list_id, user_id)
            lock_accessible_inventory(cursor, inventory_id, user_id)

            if get_linked_list_id(cursor, inventory_id, user_id) != list_id:
                raise HTTPException(409, "Linked list has changed")

            associate_item_match(cursor, inventory_id, list_id, data)


@router.post(
    "/inventories/{inventory_id}/folders",
    response_model=InventoryFolderResponse,
    status_code=201,
)
def create_inventory_folder(
    inventory_id: UUID,
    data: ResourceNameRequest,
    user_id: UUID = Depends(get_current_user_id),
):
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
def reorder_inventory_folders(
    inventory_id: UUID,
    data: FolderReorderRequest,
    user_id: UUID = Depends(get_current_user_id),
):
    reorder_collection("inventory_folders", inventory_id, user_id, data.folder_ids)


@router.patch(
    "/inventories/{inventory_id}/folders/{folder_id}",
    response_model=InventoryFolderResponse,
)
def rename_inventory_folder(
    inventory_id: UUID,
    folder_id: UUID,
    data: ResourceNameRequest,
    user_id: UUID = Depends(get_current_user_id),
):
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


@router.delete(
    "/inventories/{inventory_id}/folders/{folder_id}",
    status_code=204,
)
def delete_inventory_folder(
    inventory_id: UUID,
    folder_id: UUID,
    user_id: UUID = Depends(get_current_user_id),
):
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


@router.post(
    "/inventories/{inventory_id}/items",
    response_model=InventoryItemResponse,
    status_code=201,
)
def create_inventory_item(
    inventory_id: UUID,
    data: InventoryItemCreateRequest,
    user_id: UUID = Depends(get_current_user_id),
):
    unit = (data.unit or "").strip() or None
    notes = (data.notes or "").strip() or None

    validate_low_stock_threshold(data.quantity, data.low_stock_threshold)

    with get_connection() as conn:
        with conn.cursor() as cursor:
            space_id = lock_accessible_inventory(cursor, inventory_id, user_id)
            validate_inventory_folder(cursor, inventory_id, data.folder_id)

            item_id = resolve_item_for_creation(
                cursor,
                "inventory",
                inventory_id,
                space_id=space_id,
                name=data.name,
                catalog_id=data.catalog_id,
            )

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
def reorder_inventory_items(
    inventory_id: UUID,
    data: ItemReorderRequest,
    user_id: UUID = Depends(get_current_user_id),
):
    reorder_collection("inventory_items", inventory_id, user_id, data.item_ids)


@router.patch(
    "/inventories/{inventory_id}/items/{item_id}",
    response_model=InventoryItemResponse,
)
def update_inventory_item(
    inventory_id: UUID,
    item_id: UUID,
    data: InventoryItemUpdate,
    user_id: UUID = Depends(get_current_user_id),
):
    changes = data.model_dump(exclude_unset=True)

    if not changes:
        raise HTTPException(422, "No fields to update")

    if "name" in changes and changes["name"] is None:
        raise HTTPException(422, "Name cannot be blank")

    if "unit" in changes:
        changes["unit"] = (changes["unit"] or "").strip() or None

    if "notes" in changes:
        changes["notes"] = (changes["notes"] or "").strip() or None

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
                (
                    current["quantity"],
                    current["unit"],
                    current["notes"],
                    current["low_stock_threshold"],
                    current["folder_id"],
                    item_id,
                    inventory_id,
                ),
            )

            return {**cursor.fetchone(), "name": current["name"]}


@router.post(
    "/inventories/{inventory_id}/items/{item_id}/restock",
    response_model=ListItemResponse,
    status_code=201,
)
def restock_item(
    inventory_id: UUID,
    item_id: UUID,
    data: InventoryItemRestockRequest,
    user_id: UUID = Depends(get_current_user_id),
):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            space_id = lock_linked_resources(cursor, data.list_id, inventory_id, user_id)

            return restock_inventory_item(
                cursor,
                inventory_id,
                data.list_id,
                item_id,
                space_id,
                data.quantity,
            )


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
