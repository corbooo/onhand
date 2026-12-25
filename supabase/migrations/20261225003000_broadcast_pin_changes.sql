CREATE FUNCTION public.broadcast_pin_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    PERFORM realtime.send(
        jsonb_build_object('type', 'pins'),
        'changed',
        'onhand:user:' || COALESCE(NEW.user_id, OLD.user_id)::text,
        true
    );
    RETURN NULL;
END;
$$;

CREATE TRIGGER broadcast_pin_change
AFTER INSERT OR DELETE ON public.resource_pins
FOR EACH ROW EXECUTE FUNCTION public.broadcast_pin_change();

REVOKE EXECUTE ON FUNCTION public.broadcast_pin_change()
FROM PUBLIC, anon, authenticated;
