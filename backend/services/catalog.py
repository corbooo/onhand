from uuid import UUID

from fastapi import HTTPException
from psycopg import Cursor, sql
from psycopg.rows import DictRow

from core.permissions import ResourceType
from schemas import ItemMatch


def create_item(cursor: Cursor[DictRow], space_id: UUID, name: str) -> UUID:
    cursor.execute(
        """
        INSERT INTO public.items (space_id, name)
        VALUES (%s, %s)
        RETURNING id;
        """,
        (space_id, name),
    )

    return cursor.fetchone()["id"]


def rename_item(cursor: Cursor[DictRow], item_id: UUID, name: str) -> None:
    cursor.execute(
        """
        UPDATE public.items
        SET name = %s
        WHERE id = %s
            AND name IS DISTINCT FROM %s;
        """,
        (name, item_id, name),
    )


def detach_catalog_component(cursor: Cursor[DictRow], space_id: UUID, list_ids: list[UUID], inventory_ids: list[UUID]) -> None:
    # Clone only identities shared across the disconnected boundary.
    cursor.execute(
        """
        WITH entries AS (
            SELECT item_id, list_id = ANY(%s::uuid[]) AS inside
            FROM public.list_items
            UNION ALL
            SELECT item_id, inventory_id = ANY(%s::uuid[]) AS inside
            FROM public.inventory_items
        )
        SELECT i.id, i.name
        FROM public.items AS i
        WHERE i.space_id = %s
            AND EXISTS (SELECT 1 FROM entries WHERE item_id = i.id AND inside)
            AND EXISTS (SELECT 1 FROM entries WHERE item_id = i.id AND NOT inside)
        ORDER BY i.id
        FOR UPDATE OF i;
        """,
        (list_ids, inventory_ids, space_id),
    )

    for item in cursor.fetchall():
        new_id = create_item(cursor, space_id, item["name"])
        cursor.execute(
            "UPDATE public.list_items SET item_id = %s WHERE item_id = %s AND list_id = ANY(%s::uuid[])",
            (new_id, item["id"], list_ids),
        )
        cursor.execute(
            "UPDATE public.inventory_items SET item_id = %s WHERE item_id = %s AND inventory_id = ANY(%s::uuid[])",
            (new_id, item["id"], inventory_ids),
        )


def find_item_matches(cursor: Cursor[DictRow], inventory_id: UUID, list_id: UUID) -> list[DictRow]:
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
        AND NOT EXISTS (
            SELECT 1
            FROM public.list_items AS a
            JOIN public.list_items AS b ON b.list_id = a.list_id
            WHERE a.item_id = le.item_id AND b.item_id = ie.item_id
        )
        AND NOT EXISTS (
            SELECT 1
            FROM public.inventory_items AS a
            JOIN public.inventory_items AS b ON b.inventory_id = a.inventory_id
            WHERE a.item_id = le.item_id AND b.item_id = ie.item_id
        )
        ORDER BY le.name, le.id;
        """,
        (list_id, inventory_id),
    )

    return cursor.fetchall()


def associate_item_match(cursor: Cursor[DictRow], inventory_id: UUID, list_id: UUID, match: ItemMatch) -> None:
    cursor.execute(
        """
        SELECT li.item_id AS list_catalog_id,
            ii.item_id AS inventory_catalog_id
        FROM public.list_items AS li
        CROSS JOIN public.inventory_items AS ii
        WHERE li.id = %s AND li.list_id = %s
            AND ii.id = %s AND ii.inventory_id = %s;
        """,
        (match.list_item_id, list_id, match.inventory_item_id, inventory_id),
    )

    pair = cursor.fetchone()

    if pair is None:
        raise HTTPException(404, "Items not found")

    if pair["list_catalog_id"] == pair["inventory_catalog_id"]:
        return

    cursor.execute(
        """
        SELECT id
        FROM public.items
        WHERE id IN (%s, %s)
        ORDER BY id
        FOR UPDATE;
        """,
        (pair["list_catalog_id"], pair["inventory_catalog_id"]),
    )

    if match.model_dump() not in find_item_matches(cursor, inventory_id, list_id):
        raise HTTPException(409, "Item match is no longer available")

    cursor.execute(
        """
        UPDATE public.inventory_items
        SET item_id = %s
        WHERE item_id = %s;
        """,
        (pair["list_catalog_id"], pair["inventory_catalog_id"]),
    )
    cursor.execute(
        "UPDATE public.list_items SET item_id = %s WHERE item_id = %s",
        (pair["list_catalog_id"], pair["inventory_catalog_id"]),
    )


def linked_catalog_items_sql(resource_type: ResourceType) -> sql.SQL:
    if resource_type == "list":
        return sql.SQL("""
            SELECT ii.item_id
            FROM public.inventory_items AS ii
            JOIN public.resource_links AS rl ON ii.inventory_id = rl.inventory_id
            WHERE rl.list_id = %s
        """)

    return sql.SQL("""
        SELECT li.item_id
        FROM public.list_items AS li
        JOIN public.resource_links AS rl ON li.list_id = rl.list_id
        WHERE rl.inventory_id = %s
    """)


def find_item_suggestions(
    cursor: Cursor[DictRow], resource_type: ResourceType, resource_id: UUID, query: str, *, catalog_id: UUID | None = None
) -> list[DictRow]:
    query = query.strip()

    # Browsing identifies the exact catalog entry even for short or ambiguous names.
    explicit_list_pick = resource_type == "list" and catalog_id is not None
    if len(query) < 2 and not explicit_list_pick:
        return []

    cursor.execute(
        sql.SQL("""
            WITH candidates AS (
                SELECT DISTINCT i.id AS catalog_id, i.name
                FROM ({linked_items}) AS linked
                JOIN public.items AS i ON linked.item_id = i.id
                WHERE starts_with(lower(trim(i.name)), lower(%s))
            ),
            named AS (
                SELECT *,
                    COUNT(*) OVER (
                        PARTITION BY lower(trim(name))
                    ) AS name_count
                FROM candidates
            )
            SELECT c.catalog_id, c.name
            FROM named AS c
            WHERE (c.name_count = 1 OR %s)
            AND (%s::uuid IS NULL OR c.catalog_id = %s)
                AND NOT EXISTS (
                    SELECT 1
                    FROM {target_table} AS t
                    JOIN public.items AS i ON t.item_id = i.id
                    WHERE t.{target_column} = %s
                        AND lower(trim(i.name)) = lower(trim(c.name))
                )
            ORDER BY lower(c.name), c.catalog_id
            LIMIT 8;
        """).format(
            linked_items=linked_catalog_items_sql(resource_type),
            target_table=sql.Identifier("public", f"{resource_type}_items"),
            target_column=sql.Identifier(f"{resource_type}_id"),
        ),
        (resource_id, query, explicit_list_pick, catalog_id, catalog_id, resource_id),
    )

    return cursor.fetchall()


def resolve_item_for_creation(
    cursor: Cursor[DictRow], resource_type: ResourceType, resource_id: UUID, *, space_id: UUID, name: str, catalog_id: UUID | None
) -> UUID:
    if catalog_id is None:
        return create_item(cursor, space_id, name)

    cursor.execute(
        """
        SELECT id
        FROM public.items
        WHERE id = %s AND space_id = %s
        FOR UPDATE;
        """,
        (catalog_id, space_id),
    )

    if cursor.fetchone() is None:
        raise HTTPException(409, "Item is no longer available")

    suggestions = find_item_suggestions(cursor, resource_type, resource_id, name, catalog_id=catalog_id)
    if not suggestions or suggestions[0]["name"] != name:
        raise HTTPException(409, "Item suggestion is no longer available")

    return catalog_id

