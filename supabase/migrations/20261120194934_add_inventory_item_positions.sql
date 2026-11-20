ALTER TABLE public.inventory_items
ADD COLUMN position integer CHECK (position >= 0);

WITH ordered_items AS (
    SELECT
        id,
        ROW_NUMBER() OVER(
            PARTITION BY inventory_id
            ORDER BY created_at, id
        ) - 1 AS new_position
    FROM public.inventory_items
)
UPDATE public.inventory_items AS item
SET position = ordered_items.new_position
FROM ordered_items
WHERE item.id = ordered_items.id;