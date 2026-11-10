-- Keep privileged database functions outside the public API.
CREATE SCHEMA IF NOT EXISTS private;

CREATE FUNCTION private.create_personal_space()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO public.spaces (name, owner_id, is_personal)
    VALUES ('Personal', NEW.id, true)
    ON CONFLICT (owner_id) WHERE is_personal = true
    DO NOTHING;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.create_personal_space()
FROM PUBLIC, anon, authenticated;

CREATE TRIGGER create_personal_space_after_signup
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION private.create_personal_space();

-- Provision existing accounts that do not have a Personal Space.
INSERT INTO public.spaces (name, owner_id, is_personal)
SELECT 'Personal', id, true
FROM auth.users
ON CONFLICT (owner_id) WHERE is_personal = true
DO NOTHING;