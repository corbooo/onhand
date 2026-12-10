ALTER TABLE public.list_items
ADD COLUMN quantity_value numeric CHECK (
    quantity_value >= 0
    AND quantity_value < 'Infinity'::numeric
),
ADD COLUMN unit text CHECK (length(trim(unit)) > 0),
ADD COLUMN notes text;

ALTER TABLE public.inventory_items
ADD COLUMN notes text;

UPDATE public.list_items
SET notes = quantity
WHERE quantity <> ''
    AND notes IS NULL;