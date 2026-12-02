
WITH pending_items AS (
    SELECT
        id,
        COALESCE(
            MAX(position) OVER (PARTITION BY inventory_id),
            -1
        ) AS max_position,
        ROW_NUMBER() OVER (
            PARTITION BY inventory_id, (position IS NULL)
            ORDER BY created_at, id
        ) AS row_number
    FROM public.inventory_items
)
UPDATE public.inventory_items AS item
SET position = pending_items.max_position + pending_items.row_number
FROM pending_items
WHERE item.id = pending_items.id
    AND item.position IS NULL;

ALTER TABLE public.inventory_items
ALTER COLUMN position SET NOT NULL;

CREATE INDEX inventory_items_order_idx
ON public.inventory_items (inventory_id, position);
