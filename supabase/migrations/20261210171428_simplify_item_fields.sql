UPDATE public.list_items
SET notes = CASE
    WHEN notes IS NULL OR notes = '' THEN quantity
    ELSE notes || E'\n' || quantity
END
WHERE quantity <> ''
    AND notes IS DISTINCT FROM quantity;

ALTER TABLE public.list_items
DROP COLUMN quantity;

ALTER TABLE public.list_items
RENAME COLUMN quantity_value TO quantity;