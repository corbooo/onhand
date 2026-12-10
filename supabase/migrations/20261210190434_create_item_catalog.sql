CREATE TABLE public.items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    space_id uuid NOT NULL
        REFERENCES public.spaces(id) ON DELETE CASCADE,
    name text NOT NULL CHECK (length(trim(name)) > 0),
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.items
ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.items
FROM PUBLIC, anon, authenticated;

CREATE INDEX items_space_id_idx
ON public.items (space_id);

ALTER TABLE public.list_items
ADD COLUMN item_id uuid
REFERENCES public.items(id) ON DELETE SET NULL;

ALTER TABLE public.inventory_items
ADD COLUMN item_id uuid
REFERENCES public.items(id) ON DELETE SET NULL;

CREATE INDEX list_items_item_id_idx
ON public.list_items (item_id);

CREATE INDEX inventory_items_item_id_idx
ON public.inventory_items (item_id);