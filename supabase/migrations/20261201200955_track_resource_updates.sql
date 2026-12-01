ALTER TABLE public.lists
ADD COLUMN updated_at timestamptz;

ALTER TABLE public.inventories
ADD COLUMN updated_at timestamptz;

UPDATE public.lists SET updated_at = created_at;
UPDATE public.inventories SET updated_at = created_at;

ALTER TABLE public.lists
ALTER COLUMN updated_at SET DEFAULT now(),
ALTER COLUMN updated_at SET NOT NULL;

ALTER TABLE public.inventories
ALTER COLUMN updated_at SET DEFAULT now(),
ALTER COLUMN updated_at SET NOT NULL;

CREATE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := clock_timestamp();
    RETURN NEW;
END;
$$;


CREATE TRIGGER update_list_timestamp
BEFORE UPDATE ON public.lists
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER update_inventory_timestamp
BEFORE UPDATE ON public.inventories
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();


CREATE FUNCTION public.touch_list()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE public.lists
    SET updated_at = clock_timestamp()
    WHERE id = COALESCE(NEW.list_id, OLD.list_id);

    RETURN NULL;
END;
$$;

CREATE TRIGGER touch_list_on_item_change
AFTER INSERT OR UPDATE OR DELETE ON public.list_items
FOR EACH ROW
EXECUTE FUNCTION public.touch_list();


CREATE FUNCTION public.touch_inventory()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE public.inventories
    SET updated_at = clock_timestamp()
    WHERE id = COALESCE(NEW.inventory_id, OLD.inventory_id);

    RETURN NULL;
END;
$$;

CREATE TRIGGER touch_inventory_on_item_change
AFTER INSERT OR UPDATE OR DELETE ON public.inventory_items
FOR EACH ROW
EXECUTE FUNCTION public.touch_inventory();

CREATE TRIGGER touch_inventory_on_folder_change
AFTER INSERT OR UPDATE OR DELETE ON public.inventory_folders
FOR EACH ROW
EXECUTE FUNCTION public.touch_inventory();