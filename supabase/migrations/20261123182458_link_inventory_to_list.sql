ALTER TABLE public.inventories
ADD COLUMN linked_list_id uuid
REFERENCES public.lists(id)
ON DELETE SET NULL;