ALTER TABLE public.lists
    DROP CONSTRAINT lists_space_id_fkey,
    ADD CONSTRAINT lists_space_id_fkey
        FOREIGN KEY (space_id)
        REFERENCES public.spaces(id)
        ON DELETE CASCADE;

ALTER TABLE public.list_items
    DROP CONSTRAINT list_items_list_id_fkey,
    ADD CONSTRAINT list_items_list_id_fkey
        FOREIGN KEY (list_id)
        REFERENCES public.lists(id)
        ON DELETE CASCADE;

ALTER TABLE public.inventories
    DROP CONSTRAINT inventories_space_id_fkey,
    ADD CONSTRAINT inventories_space_id_fkey
        FOREIGN KEY (space_id)
        REFERENCES public.spaces(id)
        ON DELETE CASCADE;

ALTER TABLE public.inventory_items
    DROP CONSTRAINT inventory_items_inventory_id_fkey,
    ADD CONSTRAINT inventory_items_inventory_id_fkey
        FOREIGN KEY (inventory_id)
        REFERENCES public.inventories(id)
        ON DELETE CASCADE;