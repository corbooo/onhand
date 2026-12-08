CREATE FUNCTION public.broadcast_invitation_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    recipient_id uuid;
BEGIN
    SELECT owner_id INTO recipient_id
    FROM public.spaces
    WHERE id = NEW.space_id
        AND NOT is_personal;

    IF recipient_id IS NOT NULL THEN
        PERFORM realtime.send(
            jsonb_build_object(
                'type', 'invitations',
                'spaceId', NEW.space_id,
                'operation', TG_OP
            ),
            'changed',
            'onhand:user:' || recipient_id::text,
            true
        );
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER broadcast_invitation_change
AFTER INSERT OR UPDATE ON public.space_invitations
FOR EACH ROW
EXECUTE FUNCTION public.broadcast_invitation_change();

REVOKE EXECUTE ON FUNCTION public.broadcast_invitation_change()
FROM PUBLIC, anon, authenticated;