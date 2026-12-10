CREATE FUNCTION public.broadcast_catalog_name_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    resource record;
    recipient_id uuid;
BEGIN
    FOR resource IN
        SELECT DISTINCT list_id AS id, 'list' AS type
        FROM public.list_items
        WHERE item_id = NEW.id

        UNION

        SELECT DISTINCT inventory_id AS id, 'inventory' AS type
        FROM public.inventory_items
        WHERE item_id = NEW.id
    LOOP
        FOR recipient_id IN
            SELECT owner_id
            FROM public.spaces
            WHERE id = NEW.space_id

            UNION

            SELECT user_id
            FROM public.space_members
            WHERE space_id = NEW.space_id
        LOOP
            PERFORM realtime.send(
                jsonb_build_object(
                    'type', resource.type,
                    'resourceId', resource.id,
                    'spaceId', NEW.space_id,
                    'operation', 'UPDATE',
                    'summaryChanged', false
                ),
                'changed',
                'onhand:user:' || recipient_id::text,
                true
            );
        END LOOP;
    END LOOP;

    RETURN NULL;
END;
$$;

CREATE TRIGGER broadcast_catalog_name_change
AFTER UPDATE OF name ON public.items
FOR EACH ROW
WHEN (OLD.name IS DISTINCT FROM NEW.name)
EXECUTE FUNCTION public.broadcast_catalog_name_change();

REVOKE EXECUTE ON FUNCTION public.broadcast_catalog_name_change()
FROM PUBLIC, anon, authenticated;