CREATE OR REPLACE FUNCTION public.broadcast_resource_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    resource_id uuid;
    resource_space_id uuid;
    resource_type text;
    recipient_id uuid;
    summary_changed boolean := true;
    linked_list_ids uuid[] := ARRAY[]::uuid[];
BEGIN
    resource_id := COALESCE(NEW.id, OLD.id);
    resource_space_id := COALESCE(NEW.space_id, OLD.space_id);

    resource_type := CASE TG_TABLE_NAME
        WHEN 'lists' THEN 'list'
        WHEN 'inventories' THEN 'inventory'
    END;

    IF TG_OP = 'UPDATE' THEN
        summary_changed := OLD.name IS DISTINCT FROM NEW.name;
    END IF;

    IF TG_TABLE_NAME = 'inventories' THEN
        IF TG_OP = 'INSERT' THEN
            linked_list_ids := ARRAY[NEW.linked_list_id];
        ELSIF TG_OP = 'DELETE' THEN
            linked_list_ids := ARRAY[OLD.linked_list_id];
        ELSIF summary_changed
            OR OLD.linked_list_id IS DISTINCT FROM NEW.linked_list_id THEN
            linked_list_ids := ARRAY[OLD.linked_list_id, NEW.linked_list_id];
        END IF;
    END IF;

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
                'operation', TG_OP,
                'summaryChanged', summary_changed,
                'linkedListIds', array_remove(linked_list_ids, NULL)
            ),
            'changed',
            'onhand:user:' || recipient_id::text,
            true
        );
    END LOOP;

    RETURN NULL;
END;
$$;