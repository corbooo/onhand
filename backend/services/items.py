from decimal import Decimal
from uuid import UUID

from psycopg import Cursor
from psycopg.rows import DictRow


def insert_list_entry(
    cursor: Cursor[DictRow],
    list_id: UUID,
    space_id: UUID,
    catalog_id: UUID,
    *,
    quantity: Decimal | float | None = None,
    unit: str | None = None,
    notes: str | None = None,
) -> DictRow:
    cursor.execute(
        """
        INSERT INTO public.list_items (
            list_id, space_id, item_id,
            quantity, unit, notes, position
        )
        VALUES (
            %s, %s, %s, %s, %s, %s,
            (
                SELECT COALESCE(MAX(position), -1) + 1
                FROM public.list_items
                WHERE list_id = %s
            )
        )
        RETURNING id, quantity, unit, notes,
            checked, saved_for_later;
        """,
        (list_id, space_id, catalog_id, quantity, unit, notes, list_id),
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
