-- The legacy column is authoritative until this migration is applied.
-- Run during the coordinated backend/app cutover, with writes paused.
BEGIN;

LOCK TABLE public.lists, public.inventories, public.resource_links
    IN SHARE ROW EXCLUSIVE MODE;

-- Refresh the initial backfill in case legacy links changed since it ran.
DELETE FROM public.resource_links AS rl
WHERE NOT EXISTS (
    SELECT 1
    FROM public.inventories AS i
    WHERE i.id = rl.inventory_id
        AND i.space_id = rl.space_id
        AND i.linked_list_id = rl.list_id
);

INSERT INTO public.resource_links (space_id, list_id, inventory_id)
SELECT space_id, linked_list_id, id
FROM public.inventories
WHERE linked_list_id IS NOT NULL
ON CONFLICT (list_id, inventory_id) DO NOTHING;

DO $$
BEGIN
    IF EXISTS (
        SELECT space_id, linked_list_id, id
        FROM public.inventories
        WHERE linked_list_id IS NOT NULL
        EXCEPT
        SELECT space_id, list_id, inventory_id
        FROM public.resource_links
    ) THEN
        RAISE EXCEPTION 'Existing resource link missing';
    END IF;
END;
$$;

-- Existing resource triggers keep using this function.
CREATE OR REPLACE FUNCTION public.broadcast_resource_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    resource_id uuid := COALESCE(NEW.id, OLD.id);
    resource_space_id uuid := COALESCE(NEW.space_id, OLD.space_id);
    resource_type text;
    recipient_id uuid;
    summary_changed boolean := true;
    linked_list_ids uuid[] := ARRAY[]::uuid[];
    linked_inventory_ids uuid[] := ARRAY[]::uuid[];
BEGIN
    resource_type := CASE TG_TABLE_NAME
        WHEN 'lists' THEN 'list'
        WHEN 'inventories' THEN 'inventory'
    END;

    IF TG_OP = 'UPDATE' THEN
        summary_changed := OLD.name IS DISTINCT FROM NEW.name;
    END IF;

    IF summary_changed THEN
        IF resource_type = 'inventory' THEN
            SELECT ARRAY(SELECT list_id FROM public.resource_links WHERE inventory_id = resource_id)
            INTO linked_list_ids;
        ELSE
            SELECT ARRAY(SELECT inventory_id FROM public.resource_links WHERE list_id = resource_id)
            INTO linked_inventory_ids;
        END IF;
    END IF;

    FOR recipient_id IN
        SELECT owner_id FROM public.spaces WHERE id = resource_space_id
        UNION
        SELECT user_id FROM public.space_members WHERE space_id = resource_space_id
    LOOP
        PERFORM realtime.send(
            jsonb_build_object(
                'type', resource_type, 'resourceId', resource_id,
                'spaceId', resource_space_id, 'operation', TG_OP,
                'summaryChanged', summary_changed,
                'linkedListIds', linked_list_ids,
                'linkedInventoryIds', linked_inventory_ids
            ),
            'changed', 'onhand:user:' || recipient_id::text, true
        );
    END LOOP;
    RETURN NULL;
END;
$$;

-- Links can change without updating either resource's row.
CREATE FUNCTION public.broadcast_resource_link_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    link public.resource_links%ROWTYPE;
    recipient_id uuid;
BEGIN
    IF TG_OP = 'DELETE' THEN
        link := OLD;
    ELSE
        link := NEW;
    END IF;

    FOR recipient_id IN
        SELECT owner_id FROM public.spaces WHERE id = link.space_id
        UNION
        SELECT user_id FROM public.space_members WHERE space_id = link.space_id
    LOOP
        PERFORM realtime.send(
            jsonb_build_object(
                'type', 'inventory', 'resourceId', link.inventory_id,
                'spaceId', link.space_id, 'operation', 'UPDATE',
                'summaryChanged', false, 'linkedListIds', ARRAY[link.list_id]
            ),
            'changed', 'onhand:user:' || recipient_id::text, true
        );
        PERFORM realtime.send(
            jsonb_build_object(
                'type', 'list', 'resourceId', link.list_id,
                'spaceId', link.space_id, 'operation', 'UPDATE',
                'summaryChanged', false, 'linkedInventoryIds', ARRAY[link.inventory_id]
            ),
            'changed', 'onhand:user:' || recipient_id::text, true
        );
    END LOOP;
    RETURN NULL;
END;
$$;

CREATE TRIGGER broadcast_resource_link_change
AFTER INSERT OR DELETE ON public.resource_links
FOR EACH ROW EXECUTE FUNCTION public.broadcast_resource_link_change();

ALTER TABLE public.inventories DROP COLUMN linked_list_id;

COMMIT;
