-- Verify that every existing name has been preserved.

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM (
            SELECT item_id, space_id, name
            FROM public.list_items

            UNION ALL

            SELECT item_id, space_id, name
            FROM public.inventory_items
        ) AS entries
        LEFT JOIN public.items AS i
            ON entries.item_id = i.id
            AND entries.space_id = i.space_id
        WHERE i.id IS NULL
            OR entries.name IS DISTINCT FROM i.name
    ) THEN
        RAISE EXCEPTION
            'Catalog verification failed. Existing names must be preserved.';
    END IF;
END;
$$;


-- Finalize list items.

ALTER TABLE public.list_items
    ALTER COLUMN item_id SET NOT NULL,
    ALTER COLUMN space_id SET NOT NULL,
    DROP CONSTRAINT list_items_catalog_requires_space,
    DROP CONSTRAINT list_items_catalog_fk,
    DROP CONSTRAINT list_items_list_id_fkey,
    ADD CONSTRAINT list_items_catalog_fk
        FOREIGN KEY (space_id, item_id)
        REFERENCES public.items (space_id, id),
    DROP COLUMN name;


-- Finalize inventory items.

ALTER TABLE public.inventory_items
    ALTER COLUMN item_id SET NOT NULL,
    ALTER COLUMN space_id SET NOT NULL,
    DROP CONSTRAINT inventory_items_catalog_requires_space,
    DROP CONSTRAINT inventory_items_catalog_fk,
    DROP CONSTRAINT inventory_items_inventory_id_fkey,
    ADD CONSTRAINT inventory_items_catalog_fk
        FOREIGN KEY (space_id, item_id)
        REFERENCES public.items (space_id, id),
    DROP COLUMN name;