ALTER TABLE public.lists
ADD CONSTRAINT lists_space_id_id_key
    UNIQUE (space_id, id);

ALTER TABLE public.inventories
DROP CONSTRAINT inventories_linked_list_id_fkey,
ADD CONSTRAINT inventories_linked_list_fk
    FOREIGN KEY (space_id, linked_list_id)
    REFERENCES public.lists (space_id, id)
    ON DELETE SET NULL (linked_list_id);