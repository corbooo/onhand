DROP TRIGGER touch_list_on_item_change
ON public.list_items;

DROP TRIGGER touch_inventory_on_item_change
ON public.inventory_items;

DROP TRIGGER touch_inventory_on_folder_change
ON public.inventory_folders;


CREATE OR REPLACE FUNCTION public.touch_list()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        UPDATE public.lists
        SET updated_at = clock_timestamp()
        WHERE id IN (
            SELECT list_id FROM changed_rows
            UNION
            SELECT list_id FROM previous_rows
        );
    ELSE
        UPDATE public.lists
        SET updated_at = clock_timestamp()
        WHERE id IN (
            SELECT list_id FROM changed_rows
        );
    END IF;

    RETURN NULL;
END;
$$;


CREATE OR REPLACE FUNCTION public.touch_inventory()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        UPDATE public.inventories
        SET updated_at = clock_timestamp()
        WHERE id IN (
            SELECT inventory_id FROM changed_rows
            UNION
            SELECT inventory_id FROM previous_rows
        );
    ELSE
        UPDATE public.inventories
        SET updated_at = clock_timestamp()
        WHERE id IN (
            SELECT inventory_id FROM changed_rows
        );
    END IF;

    RETURN NULL;
END;
$$;

-- List items

CREATE TRIGGER touch_list_on_item_insert
AFTER INSERT ON public.list_items
REFERENCING NEW TABLE AS changed_rows
FOR EACH STATEMENT
EXECUTE FUNCTION public.touch_list();

CREATE TRIGGER touch_list_on_item_update
AFTER UPDATE ON public.list_items
REFERENCING OLD TABLE AS previous_rows
            NEW TABLE AS changed_rows
FOR EACH STATEMENT
EXECUTE FUNCTION public.touch_list();

CREATE TRIGGER touch_list_on_item_delete
AFTER DELETE ON public.list_items
REFERENCING OLD TABLE AS changed_rows
FOR EACH STATEMENT
EXECUTE FUNCTION public.touch_list();


-- Inventory items

CREATE TRIGGER touch_inventory_on_item_insert
AFTER INSERT ON public.inventory_items
REFERENCING NEW TABLE AS changed_rows
FOR EACH STATEMENT
EXECUTE FUNCTION public.touch_inventory();

CREATE TRIGGER touch_inventory_on_item_update
AFTER UPDATE ON public.inventory_items
REFERENCING OLD TABLE AS previous_rows
            NEW TABLE AS changed_rows
FOR EACH STATEMENT
EXECUTE FUNCTION public.touch_inventory();

CREATE TRIGGER touch_inventory_on_item_delete
AFTER DELETE ON public.inventory_items
REFERENCING OLD TABLE AS changed_rows
FOR EACH STATEMENT
EXECUTE FUNCTION public.touch_inventory();


-- Inventory folders

CREATE TRIGGER touch_inventory_on_folder_insert
AFTER INSERT ON public.inventory_folders
REFERENCING NEW TABLE AS changed_rows
FOR EACH STATEMENT
EXECUTE FUNCTION public.touch_inventory();

CREATE TRIGGER touch_inventory_on_folder_update
AFTER UPDATE ON public.inventory_folders
REFERENCING OLD TABLE AS previous_rows
            NEW TABLE AS changed_rows
FOR EACH STATEMENT
EXECUTE FUNCTION public.touch_inventory();

CREATE TRIGGER touch_inventory_on_folder_delete
AFTER DELETE ON public.inventory_folders
REFERENCING OLD TABLE AS changed_rows
FOR EACH STATEMENT
EXECUTE FUNCTION public.touch_inventory();

ALTER FUNCTION public.set_updated_at()
SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.set_updated_at()
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.touch_list()
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.touch_inventory()
FROM PUBLIC, anon, authenticated;