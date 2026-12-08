CREATE FUNCTION public.broadcast_space_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    affected_space_id uuid;
    affected_member_id uuid;
    recipient_id uuid;
    operation text;
BEGIN
    IF TG_TABLE_NAME = 'spaces' THEN
        affected_space_id := COALESCE(NEW.id, OLD.id);
    ELSE
        affected_space_id := COALESCE(NEW.space_id, OLD.space_id);
        affected_member_id := COALESCE(NEW.user_id, OLD.user_id);

        IF NOT EXISTS (
            SELECT 1 FROM public.spaces
            WHERE id = affected_space_id
        ) THEN
            RETURN NULL;
        END IF;
    END IF;

    FOR recipient_id IN
        SELECT owner_id
        FROM public.spaces
        WHERE id = affected_space_id

        UNION

        SELECT user_id
        FROM public.space_members
        WHERE space_id = affected_space_id

        UNION

        SELECT affected_member_id
        WHERE affected_member_id IS NOT NULL
    LOOP
        operation := CASE
            WHEN TG_TABLE_NAME = 'spaces' THEN TG_OP
            WHEN recipient_id = affected_member_id THEN TG_OP
            ELSE 'UPDATE'
        END;

        PERFORM realtime.send(
            jsonb_build_object(
                'type', 'space',
                'spaceId', affected_space_id,
                'operation', operation
            ),
            'changed',
            'onhand:user:' || recipient_id::text,
            true
        );
    END LOOP;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER broadcast_space_saved
AFTER INSERT OR UPDATE ON public.spaces
FOR EACH ROW
EXECUTE FUNCTION public.broadcast_space_change();

CREATE TRIGGER broadcast_space_deleted
BEFORE DELETE ON public.spaces
FOR EACH ROW
EXECUTE FUNCTION public.broadcast_space_change();

CREATE TRIGGER broadcast_membership_change
AFTER INSERT OR DELETE ON public.spaces_members
FOR EACH ROW
EXECUTE FUNCTION public.broadcast_space_change();

REVOKE EXECUTE ON FUNCTION public.broadcast_space_change()
FROM PUBLIC, anon, authenticated;