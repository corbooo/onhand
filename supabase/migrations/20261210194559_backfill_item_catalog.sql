-- Backfill list items

WITH pending AS MATERIALIZED (
    SELECT
        li.id AS entry_id,
        gen_random_uuid() AS catalog_id,
        l.space_id,
        li.name
    FROM public.list_items AS li
    JOIN public.lists AS l
        ON l.id = li.list_id
    WHERE li.item_id IS NULL
),
inserted AS (
    INSERT INTO public.items (id, space_id, name)
    SELECT catalog_id, space_id, name
    FROM pending
    RETURNING id
)
UPDATE public.list_items AS li
SET item_id = pending.catalog_id
FROM pending
JOIN inserted ON inserted.id = pending.catalog_id
WHERE li.id = pending.entry_id;


-- Backfill inventory items

WITH pending AS MATERIALIZED (
    SELECT
        ii.id AS entry_id,
        gen_random_uuid() AS catalog_id,
        i.space_id,
        ii.name
    FROM public.inventory_items AS ii
    JOIN public.inventories AS i
        ON i.id = ii.inventory_id
    WHERE ii.item_id IS NULL
),
inserted AS (
    INSERT INTO public.items (id, space_id, name)
    SELECT catalog_id, space_id, name
    FROM pending
    RETURNING id
)
UPDATE public.inventory_items AS ii
SET item_id = pending.catalog_id
FROM pending
JOIN inserted ON inserted.id = pending.catalog_id
WHERE ii.id = pending.entry_id;