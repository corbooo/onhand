ALTER TABLE public.list_items
ADD COLUMN position integer CHECK (position >= 0);

WITH ordered_items AS (
    SELECT
        id,
        ROW_NUMBER() OVER (
            PARTITION BY list_id
            ORDER BY created_at, id
        ) - 1 AS new_position
    FROM public.list_items
)
UPDATE public.list_items AS item
SET position = ordered_items.new_position
FROM ordered_items
WHERE item.id = ordered_items.id;

ALTER TABLE public.list_items
ALTER COLUMN position SET NOT NULL;

CREATE INDEX list_items_order_idx
ON public.list_items (list_id, position);