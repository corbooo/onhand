from collections.abc import Callable, Iterable
from decimal import Decimal
from typing import TypeVar
from uuid import UUID

from fastapi import HTTPException
from psycopg import Cursor
from psycopg.rows import DictRow

from schemas import InventoryItemCreateRequest, InventoryItemUpdate, ListItemCreateRequest, ListItemUpdate
from services.catalog import resolve_item_for_creation

Entry = TypeVar("Entry")


def item_changes(data: ListItemUpdate | InventoryItemUpdate) -> dict:
    changes = data.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(422, "No fields to update")
    if "name" in changes and changes["name"] is None:
        raise HTTPException(422, "Name cannot be blank")
    return changes


def import_entries(items: Iterable[Entry], create_entry: Callable[[Entry], DictRow]) -> list[DictRow]:
    # Propagate errors so the caller's transaction rolls back the entire batch.
    entries = []
    for index, item in enumerate(items, start=1):
        try:
            entries.append(create_entry(item))
        except HTTPException as exc:
            raise HTTPException(exc.status_code, f"Item {index}: {exc.detail}", headers=exc.headers) from exc
    return entries


def insert_list_entry(
    cursor: Cursor[DictRow],
    list_id: UUID,
    space_id: UUID,
    catalog_id: UUID,
    *,
    quantity: Decimal | float | None = None,
    unit: str | None = None,
    notes: str | None = None,
    checked: bool = False,
    saved_for_later: bool = False,
) -> DictRow:
    cursor.execute(
        """
        INSERT INTO public.list_items (
            list_id, space_id, item_id,
            quantity, unit, notes, checked, saved_for_later, position
        )
        VALUES (
            %s, %s, %s, %s, %s, %s, %s, %s,
            (
                SELECT COALESCE(MAX(position), -1) + 1
                FROM public.list_items
                WHERE list_id = %s
            )
        )
        RETURNING id, quantity, unit, notes,
            checked, saved_for_later;
        """,
        (list_id, space_id, catalog_id, quantity, unit, notes, checked, saved_for_later, list_id),
    )

    return cursor.fetchone()


def insert_inventory_entry(
    cursor: Cursor[DictRow],
    inventory_id: UUID,
    space_id: UUID,
    catalog_id: UUID,
    *,
    quantity: Decimal | float | None = None,
    unit: str | None = None,
    notes: str | None = None,
    low_stock_threshold: float | None = None,
    folder_id: UUID | None = None,
) -> DictRow:
    cursor.execute(
        """
        INSERT INTO public.inventory_items (
            inventory_id, space_id, item_id,
            quantity, unit, notes, low_stock_threshold,
            folder_id, position
        )
        VALUES (
            %s, %s, %s, %s, %s, %s, %s, %s,
            (
                SELECT COALESCE(MAX(position), -1) + 1
                FROM public.inventory_items
                WHERE inventory_id = %s
            )
        )
        RETURNING id, quantity, unit, notes,
            low_stock_threshold, folder_id;
        """,
        (inventory_id, space_id, catalog_id, quantity, unit, notes, low_stock_threshold, folder_id, inventory_id),
    )

    return cursor.fetchone()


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


def validate_low_stock_threshold(quantity: float | None, threshold: float | None) -> None:
    if threshold is not None and quantity is None:
        raise HTTPException(422, "A low-stock threshold requires a quantity")


def create_list_entry(
    cursor: Cursor[DictRow], list_id: UUID, space_id: UUID, data: ListItemCreateRequest, *, checked: bool = False, saved_for_later: bool = False
) -> DictRow:
    item_id = resolve_item_for_creation(cursor, "list", list_id, space_id=space_id, name=data.name, catalog_id=data.catalog_id)
    entry = insert_list_entry(
        cursor, list_id, space_id, item_id, quantity=data.quantity, unit=data.unit, notes=data.notes, checked=checked, saved_for_later=saved_for_later
    )

    return {**entry, "name": data.name}


def create_inventory_entry(cursor: Cursor[DictRow], inventory_id: UUID, space_id: UUID, data: InventoryItemCreateRequest) -> DictRow:
    validate_inventory_folder(cursor, inventory_id, data.folder_id)
    item_id = resolve_item_for_creation(cursor, "inventory", inventory_id, space_id=space_id, name=data.name, catalog_id=data.catalog_id)
    entry = insert_inventory_entry(
        cursor,
        inventory_id,
        space_id,
        item_id,
        quantity=data.quantity,
        unit=data.unit,
        notes=data.notes,
        low_stock_threshold=data.low_stock_threshold,
        folder_id=data.folder_id,
    )

    return {**entry, "name": data.name}
