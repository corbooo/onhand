CREATE TABLE public.inventory_folders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    inventory_id uuid NOT NULL
        REFERENCES public.inventories(id) ON DELETE CASCADE,
    name text NOT NULL CHECK (length(trim(name)) > 0),
    position integer NOT NULL CHECK (position >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),

    UNIQUE (inventory_id, id)
);

ALTER TABLE public.inventory_folders
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.inventory_items
ADD COLUMN folder_id uuid;

ALTER TABLE public.inventory_items
ADD CONSTRAINT inventory_items_folder_fk
    FOREIGN KEY (inventory_id, folder_id)
    REFERENCES public.inventory_folders (inventory_id, id)
    ON DELETE SET NULL (folder_id);

CREATE INDEX inventory_folders_order_idx
ON public.inventory_folders (inventory_id, position);

CREATE INDEX inventory_items_folder_idx
ON public.inventory_items (inventory_id, folder_id);