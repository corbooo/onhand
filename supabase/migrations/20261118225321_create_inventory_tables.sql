CREATE TABLE public.inventories (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    space_id uuid NOT NULL REFERENCES public.spaces(id),
    name text NOT NULL CHECK (length(trim(name)) > 0),
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.inventories
ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.inventory_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    inventory_id uuid NOT NULL REFERENCES public.inventories(id),
    name text NOT NULL CHECK (length(trim(name)) > 0),
    quantity numeric CHECK (quantity >= 0 AND quantity < 'Infinity'::numeric),
    unit text CHECK (length(trim(unit)) > 0),
    low_stock_threshold numeric CHECK (
        low_stock_threshold >= 0
        AND low_stock_threshold < 'Infinity'::numeric
    ),
    created_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT inventory_items_threshold_requires_quantity
        CHECK (low_stock_threshold IS NULL OR quantity IS NOT NULL)
);

ALTER TABLE public.inventory_items
ENABLE ROW LEVEL SECURITY;

CREATE INDEX inventories_space_id_idx
ON public.inventories (space_id);

CREATE INDEX inventory_items_inventory_id_idx
ON public.inventory_items (inventory_id);