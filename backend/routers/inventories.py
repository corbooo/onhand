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
    FolderReorderRequest,
    InventoryDetailResponse,
    InventoryFolderResponse,
    InventoryItemCreateRequest,
    InventoryItemResponse,
    InventoryItemUpdate,
    InventoryLinkUpdate,
    InventoryResponse,
)

router = APIRouter(tags=["Inventories"])


def lock_owned_inventory(
    cursor: Cursor[DictRow], inventory_id: UUID, user_id: UUID
) -> None:
    cursor.execute(
        """
        SELECT i.id
        FROM public.inventories AS i
        JOIN public.spaces AS s ON i.space_id = s.id
        WHERE i.id = %s AND s.owner_id = %s
        FOR UPDATE OF i;
    """,
        [inventory_id, user_id],
    )

    if cursor.fetchone() is None:
        raise HTTPException(status_code=404, detail="Inventory not found")


def validate_inventory_folder(
    cursor: Cursor[DictRow], inventory_id: UUID, folder_id: UUID | None
) -> None:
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
        raise HTTPException(
            status_code=422,
            detail="Folder must belong to the same Inventory",
        )


@router.get("/spaces/{space_id}/inventories", response_model=list[InventoryResponse])
def get_space_inventories(space_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            require_owned_space(cursor, space_id, user_id)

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


@router.post(
    "/spaces/{space_id}/inventories", response_model=InventoryResponse, status_code=201
)
def create_space_inventory(
    space_id: UUID,
    data: ResourceNameRequest,
    user_id: UUID = Depends(get_current_user_id),
):
    name = data.name

    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO public.inventories (space_id, name)
                SELECT id, %s
                FROM public.spaces
                WHERE id = %s AND owner_id = %s
                RETURNING id, space_id, name;
            """,
                (name, space_id, user_id),
            )

            new_inventory = cursor.fetchone()

            if new_inventory is None:
                raise HTTPException(status_code=404, detail="Space not found")

            return new_inventory


@router.get("/inventories/{inventory_id}", response_model=InventoryDetailResponse)
def get_inventory_detail(
    inventory_id: UUID, user_id: UUID = Depends(get_current_user_id)
):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                SELECT i.id, i.space_id, i.name, i.linked_list_id, s.name AS space_name
                FROM public.inventories AS i
                JOIN public.spaces AS s ON i.space_id = s.id
                WHERE i.id = %s AND s.owner_id = %s;
            """,
                (inventory_id, user_id),
            )

            inventory = cursor.fetchone()

            if inventory is None:
                raise HTTPException(status_code=404, detail="Inventory not found")

            cursor.execute(
                """
                SELECT id, name, quantity, unit, low_stock_threshold, folder_id
                FROM public.inventory_items
                WHERE inventory_id = %s
                ORDER BY position NULLS LAST, created_at, id;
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


@router.patch("/inventories/{inventory_id}", response_model=InventoryResponse)
def rename_inventory(
    inventory_id: UUID,
    data: ResourceNameRequest,
    user_id: UUID = Depends(get_current_user_id),
):
    name = data.name

    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                UPDATE public.inventories AS i
                SET name = %s
                FROM public.spaces AS s
                WHERE i.id = %s
                    AND i.space_id = s.id
                    AND s.owner_id = %s
                RETURNING i.id, i.space_id, i.name
            """,
                (name, inventory_id, user_id),
            )

            updated_inventory = cursor.fetchone()

            if updated_inventory is None:
                raise HTTPException(status_code=404, detail="Inventory not found")

            return updated_inventory


@router.patch(
    "/inventories/{inventory_id}/linked-list", response_model=InventoryLinkUpdate
)
def set_linked_inventory(
    inventory_id: UUID,
    data: InventoryLinkUpdate,
    user_id: UUID = Depends(get_current_user_id),
):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_owned_inventory(cursor, inventory_id, user_id)

            if data.linked_list_id is not None:
                cursor.execute(
                    """
                    SELECT l
                    FROM public.lists AS l
                    JOIN public.inventories AS i
                        ON l.space_id = i.space_id
                    WHERE l.id = %s AND i.id = %s;
                """,
                    (data.linked_list_id, inventory_id),
                )

                if cursor.fetchone() is None:
                    raise HTTPException(
                        status_code=422, detail="List must belong to the same Space"
                    )

            cursor.execute(
                """
                UPDATE public.inventories
                SET linked_list_id = %s
                WHERE id = %s
                RETURNING linked_list_id;
            """,
                (data.linked_list_id, inventory_id),
            )

            return cursor.fetchone()


@router.delete("/inventories/{inventory_id}", status_code=204)
def delete_inventory(inventory_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_owned_inventory(cursor, inventory_id, user_id)

            cursor.execute(
                """
                DELETE FROM public.inventory_items
                WHERE inventory_id = %s;
            """,
                (inventory_id,),
            )

            cursor.execute(
                """
                DELETE FROM public.inventories
                WHERE id = %s;
            """,
                (inventory_id,),
            )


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
            lock_owned_inventory(cursor, inventory_id, user_id)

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


@router.patch(
    "/inventories/{inventory_id}/folders/reorder",
    status_code=204,
)
def reorder_inventory_folders(
    inventory_id: UUID,
    data: FolderReorderRequest,
    user_id: UUID = Depends(get_current_user_id),
):
    if len(data.folder_ids) != len(set(data.folder_ids)):
        raise HTTPException(status_code=422, detail="Duplicate folder IDs")

    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_owned_inventory(cursor, inventory_id, user_id)

            cursor.execute(
                """
                SELECT id
                FROM public.inventory_folders
                WHERE inventory_id = %s;
                """,
                (inventory_id,),
            )

            existing_ids = {row["id"] for row in cursor.fetchall()}

            if existing_ids != set(data.folder_ids):
                raise HTTPException(
                    status_code=409,
                    detail="Inventory folders have changed. Refresh and try again.",
                )

            cursor.execute(
                """
                UPDATE public.inventory_folders AS folder
                SET position = ordered.new_position - 1
                FROM unnest(%s::uuid[]) WITH ORDINALITY
                    AS ordered(id, new_position)
                WHERE folder.id = ordered.id
                    AND folder.inventory_id = %s;
                """,
                (data.folder_ids, inventory_id),
            )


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
            lock_owned_inventory(cursor, inventory_id, user_id)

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
                raise HTTPException(
                    status_code=404,
                    detail="Folder not found",
                )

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
            lock_owned_inventory(cursor, inventory_id, user_id)

            cursor.execute(
                """
                DELETE FROM public.inventory_folders
                WHERE id = %s AND inventory_id = %s
                RETURNING id;
                """,
                (folder_id, inventory_id),
            )

            if cursor.fetchone() is None:
                raise HTTPException(
                    status_code=404,
                    detail="Folder not found",
                )


def validate_low_stock_threshold(
    quantity: float | None, threshold: float | None
) -> None:
    if threshold is not None and quantity is None:
        raise HTTPException(
            status_code=422, detail="A low-stock threshold requires a quantity"
        )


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
    name = data.name
    unit = (data.unit or "").strip() or None

    validate_low_stock_threshold(data.quantity, data.low_stock_threshold)

    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_owned_inventory(cursor, inventory_id, user_id)
            validate_inventory_folder(cursor, inventory_id, data.folder_id)

            cursor.execute(
                """
                WITH pending_items AS (
                    SELECT id,
                        (
                            SELECT COALESCE(MAX(position), -1)
                            FROM public.inventory_items
                            WHERE inventory_id = %s
                        ) + ROW_NUMBER() OVER (
                            ORDER BY created_at, id
                        ) AS new_position
                    FROM public.inventory_items
                    WHERE inventory_id = %s
                        AND position IS NULL
                )
                UPDATE public.inventory_items AS item
                SET position = pending_items.new_position
                FROM pending_items
                WHERE item.id = pending_items.id;
            """,
                [inventory_id, inventory_id],
            )

            cursor.execute(
                """
                INSERT INTO public.inventory_items (
                    inventory_id,
                    name,
                    quantity,
                    unit,
                    low_stock_threshold,
                    folder_id,
                    position
                )
                VALUES (
                    %s, %s, %s, %s, %s, %s,
                    (
                        SELECT COALESCE(MAX(position), -1) + 1
                        FROM public.inventory_items
                        WHERE inventory_id = %s
                    )
                )
                RETURNING id, name, quantity, unit, low_stock_threshold, folder_id;
                """,
                (
                    inventory_id,
                    name,
                    data.quantity,
                    unit,
                    data.low_stock_threshold,
                    data.folder_id,
                    inventory_id,
                ),
            )

            return cursor.fetchone()


@router.patch("/inventories/{inventory_id}/items/reorder", status_code=204)
def reorder_inventory_items(
    inventory_id: UUID,
    data: ItemReorderRequest,
    user_id: UUID = Depends(get_current_user_id),
):
    if len(data.item_ids) != len(set(data.item_ids)):
        raise HTTPException(status_code=422, detail="Duplicate item IDs")

    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_owned_inventory(cursor, inventory_id, user_id)

            cursor.execute(
                """
                SELECT id
                FROM public.inventory_items
                WHERE inventory_id = %s;
            """,
                (inventory_id,),
            )

            existing_ids = {row["id"] for row in cursor.fetchall()}

            if existing_ids != set(data.item_ids):
                raise HTTPException(
                    status_code=409,
                    detail="Inventory items have changed. Refresh and try again.",
                )

            cursor.execute(
                """
                UPDATE public.inventory_items AS item
                SET position = ordered.new_position - 1
                FROM unnest(%s::uuid[]) WITH ORDINALITY
                    AS ordered(id, new_position)
                WHERE item.id = ordered.id
                    AND item.inventory_id = %s;
            """,
                (data.item_ids, inventory_id),
            )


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
        raise HTTPException(status_code=422, detail="No fields to update")

    if "name" in changes and changes["name"] is None:
        raise HTTPException(status_code=422, detail="Name cannot be blank")

    if "unit" in changes:
        changes["unit"] = (changes["unit"] or "").strip() or None

    with get_connection() as conn:
        with get_connection() as conn:
            with conn.cursor() as cursor:
                lock_owned_inventory(cursor, inventory_id, user_id)

                if "folder_id" in changes:
                    validate_inventory_folder(cursor, inventory_id, changes["folder_id"])

            cursor.execute(
                """
                SELECT it.id,
                    it.name,
                    it.quantity,
                    it.unit,
                    it.low_stock_threshold,
                    it.folder_id
                FROM public.inventory_items AS it
                JOIN public.inventories AS i ON it.inventory_id = i.id
                JOIN public.spaces AS s ON i.space_id = s.id
                WHERE it.id = %s
                    AND i.id = %s
                    AND s.owner_id = %s
                FOR UPDATE OF it;
                """,
                (item_id, inventory_id, user_id),
            )

            current = cursor.fetchone()

            if current is None:
                raise HTTPException(status_code=404, detail="Item not found")

            current.update(changes)

            validate_low_stock_threshold(
                current["quantity"], current["low_stock_threshold"]
            )

            cursor.execute(
                """
                UPDATE public.inventory_items
                SET name = %s,
                    quantity = %s,
                    unit = %s,
                    low_stock_threshold = %s,
                    folder_id = %s
                WHERE id = %s AND inventory_id = %s
                RETURNING id, name, quantity, unit,
                    low_stock_threshold, folder_id;
                """,
                (
                    current["name"],
                    current["quantity"],
                    current["unit"],
                    current["low_stock_threshold"],
                    current["folder_id"],
                    item_id,
                    inventory_id,
                ),
            )

            return cursor.fetchone()


@router.delete("/inventories/{inventory_id}/items/{item_id}", status_code=204)
def delete_inventory_item(
    inventory_id: UUID, item_id: UUID, user_id: UUID = Depends(get_current_user_id)
):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_owned_inventory(cursor, inventory_id, user_id)

            cursor.execute(
                """
                DELETE FROM public.inventory_items
                WHERE id = %s AND inventory_id = %s
                RETURNING id;
            """,
                (item_id, inventory_id),
            )

            if cursor.fetchone() is None:
                raise HTTPException(status_code=404, detail="Item not found")
