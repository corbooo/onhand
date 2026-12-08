CREATE FUNCTION public.broadcast_resource_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    resource_id uuid;
    resource_space_id uuid;
    resource_type text;
    recipient_id uuid;
BEGIN
    resource_id := COALESCE(NEW.id, OLD.id);
    resource_space_id := COALESCE(NEW.space_id, OLD.space_id);

    resource_type := CASE TG_TABLE_NAME
        WHEN 'lists' THEN 'list'
        WHEN 'inventories' THEN 'inventory'
    END;

    FOR recipient_id IN
        SELECT owner_id
        FROM public.spaces
        WHERE id = resource_space_id

        UNION

        SELECT user_id
        FROM public.space_members
        WHERE space_id = resource_space_id
    LOOP
        PERFORM realtime.send(
            jsonb_build_object(
                'type', resource_type,
                'resourceId', resource_id,
                'spaceId', resource_space_id,
                'operation', TG_OP
            ),
            'changed',
            'onhand:user:' || recipient_id::text,
            true
        );
    END LOOP;

    RETURN NULL;
END;
$$;

CREATE TRIGGER broadcast_list_change
AFTER INSERT OR UPDATE OR DELETE
ON public.lists
FOR EACH ROW
EXECUTE FUNCTION public.broadcast_resource_change();

CREATE TRIGGER broadcast_inventory_change
AFTER INSERT OR UPDATE OR DELETE
ON public.inventories
FOR EACH ROW
EXECUTE FUNCTION public.broadcast_resource_change();

REVOKE EXECUTE ON FUNCTION public.broadcast_resource_change()
FROM PUBLIC, anon, authenticated;