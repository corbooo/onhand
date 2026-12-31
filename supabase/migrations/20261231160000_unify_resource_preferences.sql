-- Coordinated cutover. Pause backend writes until the matching backend is running.
BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE public.resource_pins, public.resource_positions IN ACCESS EXCLUSIVE MODE;

-- Refuse to discard fields added outside the reviewed migration history.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND (
            (table_name = 'resource_pins' AND column_name NOT IN ('id', 'user_id', 'list_id', 'inventory_id', 'created_at'))
            OR (table_name = 'resource_positions' AND column_name NOT IN ('id', 'user_id', 'list_id', 'inventory_id', 'position'))
        )
    ) THEN
        RAISE EXCEPTION 'Unexpected resource preference columns. Review the schema before migrating.';
    END IF;
END;
$$;

-- One row per user and resource. Keep typed foreign keys and automatic cleanup.
CREATE TABLE public.resource_preferences (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    list_id uuid REFERENCES public.lists(id) ON DELETE CASCADE,
    inventory_id uuid REFERENCES public.inventories(id) ON DELETE CASCADE,
    pinned_at timestamptz,
    position integer CHECK (position >= 0),

    CHECK (num_nonnulls(list_id, inventory_id) = 1),
    CHECK (pinned_at IS NOT NULL OR position IS NOT NULL),
    UNIQUE (user_id, list_id),
    UNIQUE (user_id, inventory_id)
);

ALTER TABLE public.resource_preferences ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.resource_preferences FROM PUBLIC, anon, authenticated;

-- Keep the old pin ID as the tie-breaker for pins created at the same instant.
INSERT INTO public.resource_preferences (id, user_id, list_id, inventory_id, pinned_at, position)
SELECT coalesce(p.id, o.id), coalesce(p.user_id, o.user_id),
       coalesce(p.list_id, o.list_id), coalesce(p.inventory_id, o.inventory_id),
       p.created_at, o.position
FROM public.resource_pins AS p
FULL JOIN public.resource_positions AS o
    ON p.user_id = o.user_id
    AND (p.list_id = o.list_id OR p.inventory_id = o.inventory_id);

-- Unique keys make counts plus a missing-row check sufficient in both directions.
DO $$
BEGIN
    IF (SELECT count(*) FROM public.resource_pins) <>
       (SELECT count(pinned_at) FROM public.resource_preferences)
    OR EXISTS (
        SELECT id, user_id, list_id, inventory_id, created_at FROM public.resource_pins
        EXCEPT
        SELECT id, user_id, list_id, inventory_id, pinned_at FROM public.resource_preferences
    ) THEN
        RAISE EXCEPTION 'Pin verification failed';
    END IF;

    IF (SELECT count(*) FROM public.resource_positions) <>
       (SELECT count(position) FROM public.resource_preferences)
    OR EXISTS (
        SELECT user_id, list_id, inventory_id, position FROM public.resource_positions
        EXCEPT
        SELECT user_id, list_id, inventory_id, position FROM public.resource_preferences
    ) THEN
        RAISE EXCEPTION 'Resource order verification failed';
    END IF;
END;
$$;

-- Install after copying. Reordering alone must never broadcast a pin change.
CREATE TRIGGER pin_added AFTER INSERT ON public.resource_preferences
FOR EACH ROW WHEN (NEW.pinned_at IS NOT NULL)
EXECUTE FUNCTION public.broadcast_pin_change();

CREATE TRIGGER pin_removed AFTER DELETE ON public.resource_preferences
FOR EACH ROW WHEN (OLD.pinned_at IS NOT NULL)
EXECUTE FUNCTION public.broadcast_pin_change();

CREATE TRIGGER pin_changed AFTER UPDATE OF pinned_at ON public.resource_preferences
FOR EACH ROW WHEN (OLD.pinned_at IS DISTINCT FROM NEW.pinned_at)
EXECUTE FUNCTION public.broadcast_pin_change();

-- Common read model. Writes and resource-specific constraints stay on the base tables.
CREATE VIEW public.resources WITH (security_invoker = true) AS
SELECT id, space_id, name, 'list'::text AS type, created_at, updated_at FROM public.lists
UNION ALL
SELECT id, space_id, name, 'inventory'::text AS type, created_at, updated_at FROM public.inventories;

REVOKE ALL ON public.resources FROM PUBLIC, anon, authenticated;

-- No CASCADE. An unknown dependency must abort the entire migration.
DROP TABLE public.resource_pins, public.resource_positions;
COMMIT;
