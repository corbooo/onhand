ALTER TABLE public.spaces
ADD COLUMN owner_id UUID
REFERENCES auth.users(id)
ON DELETE RESTRICT;

CREATE INDEX idx_spaces_owner_id
ON public.spaces(owner_id);