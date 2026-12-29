from math import isfinite
from uuid import UUID

from fastapi import HTTPException
from psycopg import Cursor
from psycopg.rows import DictRow

from core.permissions import lock_accessible_inventory, lock_accessible_list
from services.items import insert_inventory_entry, insert_list_entry


def lock_linked_resources(cursor: Cursor[DictRow], list_id: UUID, inventory_id: UUID, user_id: UUID) -> UUID:
    space_id = lock_accessible_list(cursor, list_id, user_id)
    inventory_space_id = lock_accessible_inventory(cursor, inventory_id, user_id)

    if space_id != inventory_space_id:
        raise HTTPException(422, "Inventory must belong to the same Space")

    cursor.execute(
        """
        SELECT 1
        FROM public.inventories
        WHERE id = %s AND linked_list_id = %s;
        """,
        (inventory_id, list_id),
    )

    if cursor.fetchone() is None:
        raise HTTPException(409, "Inventory is not linked to this list")

    return space_id


def transfer_list_item(cursor: Cursor[DictRow], list_id: UUID, inventory_id: UUID, item_id: UUID, space_id: UUID) -> None:
    cursor.execute(
        """
        SELECT li.item_id AS catalog_id,
            li.quantity, li.unit, li.notes,
            li.checked, i.name
        FROM public.list_items AS li
        JOIN public.items AS i ON li.item_id = i.id
        WHERE li.id = %s AND li.list_id = %s
        FOR UPDATE OF li, i;
        """,
        (item_id, list_id),
    )

    source = cursor.fetchone()

    if source is None:
        raise HTTPException(404, "Item not found")

    name = source["name"]

    if not source["checked"]:
        raise HTTPException(409, f"{name}: Check the item before transferring")

    cursor.execute(
        """
        SELECT ii.id, ii.item_id AS catalog_id,
            ii.quantity, ii.unit
        FROM public.inventory_items AS ii
        JOIN public.items AS i ON ii.item_id = i.id
        WHERE ii.inventory_id = %s
            AND (
                ii.item_id = %s
                OR lower(trim(i.name)) = lower(trim(%s))
            );
        """,
        (inventory_id, source["catalog_id"], source["name"]),
    )

    candidates = cursor.fetchall()

    matches = [entry for entry in candidates if entry["catalog_id"] == source["catalog_id"]]

    if len(matches) > 1:
        raise HTTPException(409, f"{name}: Multiple inventory entries match this item")

    if not matches:
        if candidates:
            raise HTTPException(409, f"{name}: Match the existing inventory item before transferring")

        insert_inventory_entry(
            cursor, inventory_id, space_id, source["catalog_id"], quantity=source["quantity"], unit=source["unit"], notes=source["notes"]
        )

    elif source["quantity"] is not None:
        target = matches[0]

        source_unit = (source["unit"] or "").strip()
        target_unit = (target["unit"] or "").strip()

        if target["quantity"] is None:
            raise HTTPException(409, f"{name}: Existing inventory quantity is unknown")

        if source_unit and target_unit and source_unit.casefold() != target_unit.casefold():
            raise HTTPException(409, f"{name}: Item units do not match")

        if not isfinite(float(target["quantity"] + source["quantity"])):
            raise HTTPException(409, f"{name}: Combined quantity is too large")

        cursor.execute(
            """
            UPDATE public.inventory_items
            SET quantity = quantity + %s,
                unit = %s
            WHERE id = %s AND inventory_id = %s;
            """,
            (source["quantity"], target_unit or source_unit or None, target["id"], inventory_id),
        )

    cursor.execute(
        """
        DELETE FROM public.list_items
        WHERE id = %s AND list_id = %s;
        """,
        (item_id, list_id),
    )


def restock_inventory_item(
    cursor: Cursor[DictRow], inventory_id: UUID, list_id: UUID, item_id: UUID, space_id: UUID, quantity: float | None
) -> DictRow:
    cursor.execute(
        """
        SELECT ii.item_id AS catalog_id, i.name, ii.unit
        FROM public.inventory_items AS ii
        JOIN public.items AS i ON ii.item_id = i.id
        WHERE ii.id = %s AND ii.inventory_id = %s
        FOR UPDATE OF ii, i;
        """,
        (item_id, inventory_id),
    )

    source = cursor.fetchone()

    if source is None:
        raise HTTPException(404, "Item not found")

    cursor.execute(
        """
        SELECT 1
        FROM public.list_items AS li
        JOIN public.items AS i ON li.item_id = i.id
        WHERE li.list_id = %s
            AND (
                li.item_id = %s
                OR lower(trim(i.name)) = lower(trim(%s))
            );
        """,
        (list_id, source["catalog_id"], source["name"]),
    )

    if cursor.fetchone() is not None:
        raise HTTPException(409, f"{source['name']}: Item already exists in the linked list")

    entry = insert_list_entry(cursor, list_id, space_id, source["catalog_id"], quantity=quantity, unit=source["unit"])

    return {**entry, "name": source["name"]}
