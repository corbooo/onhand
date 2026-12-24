from uuid import UUID

from psycopg import Cursor
from psycopg.rows import DictRow


def create_item(
    cursor: Cursor[DictRow],
    space_id: UUID,
    name: str,
) -> UUID:
    cursor.execute(
        """
        INSERT INTO public.items (space_id, name)
        VALUES (%s, %s)
        RETURNING id;
        """,
        (space_id, name),
    )

    return cursor.fetchone()["id"]


def rename_item(
    cursor: Cursor[DictRow],
    item_id: UUID,
    name: str,
) -> None:
    cursor.execute(
        """
        UPDATE public.items
        SET name = %s
        WHERE id = %s
            AND name IS DISTINCT FROM %s;
        """,
        (name, item_id, name),
    )


def find_item_matches(
    cursor: Cursor[DictRow],
    inventory_id: UUID,
    list_id: UUID,
) -> list[DictRow]:
    cursor.execute(
        """
        WITH list_entries AS (
            SELECT li.id, li.item_id, i.name,
                lower(trim(i.name)) AS normalized_name,
                COUNT(*) OVER (
                    PARTITION BY lower(trim(i.name))
                ) AS name_count
            FROM public.list_items AS li
            JOIN public.items AS i ON li.item_id = i.id
            WHERE li.list_id = %s
        ),
        inventory_entries AS (
            SELECT ii.id, ii.item_id, i.name,
                lower(trim(i.name)) AS normalized_name,
                COUNT(*) OVER (
                    PARTITION BY lower(trim(i.name))
                ) AS name_count
            FROM public.inventory_items AS ii
            JOIN public.items AS i ON ii.item_id = i.id
            WHERE ii.inventory_id = %s
        )
        SELECT le.id AS list_item_id,
            ie.id AS inventory_item_id,
            le.name AS list_name,
            ie.name AS inventory_name
        FROM list_entries AS le
        JOIN inventory_entries AS ie USING (normalized_name)
        WHERE le.item_id <> ie.item_id
            AND le.name_count = 1
            AND ie.name_count = 1
        ORDER BY le.name, le.id;
        """,
        (list_id, inventory_id),
    )

    return cursor.fetchall()
