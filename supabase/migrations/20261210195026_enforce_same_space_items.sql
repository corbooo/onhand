ALTER TABLE public.items
ADD CONSTRAINT items_space_id_id_key
    UNIQUE (space_id, id);

ALTER TABLE public.inventories
ADD CONSTRAINT inventories_space_id_id_key
    UNIQUE (space_id, id);

ALTER TABLE public.list_items
ADD COLUMN space_id uuid;

ALTER TABLE public.inventory_items
ADD COLUMN space_id uuid;

UPDATE public.list_items AS li
SET space_id = l.space_id
FROM public.lists AS l
WHERE li.list_id = l.id;

UPDATE public.inventory_items AS ii
SET space_id = i.space_id
FROM public.inventories AS i
WHERE ii.inventory_id = i.id;

ALTER TABLE public.list_items
DROP CONSTRAINT list_items_item_id_fkey,
ADD CONSTRAINT list_items_catalog_fk
    FOREIGN KEY (space_id, item_id)
    REFERENCES public.items (space_id, id)
    ON DELETE SET NULL (item_id),
ADD CONSTRAINT list_items_resource_fk
    FOREIGN KEY (space_id, list_id)
    REFERENCES public.lists (space_id, id)
    ON DELETE CASCADE,
ADD CONSTRAINT list_items_catalog_requires_space
    CHECK (item_id IS NULL OR space_id IS NOT NULL);

ALTER TABLE public.inventory_items
DROP CONSTRAINT inventory_items_item_id_fkey,
ADD CONSTRAINT inventory_items_catalog_fk
    FOREIGN KEY (space_id, item_id)
    REFERENCES public.items (space_id, id)
    ON DELETE SET NULL (item_id),
ADD CONSTRAINT inventory_items_resource_fk
    FOREIGN KEY (space_id, inventory_id)
    REFERENCES public.inventories (space_id, id)
    ON DELETE CASCADE,
ADD CONSTRAINT inventory_items_catalog_requires_space
    CHECK (item_id IS NULL OR space_id IS NOT NULL);