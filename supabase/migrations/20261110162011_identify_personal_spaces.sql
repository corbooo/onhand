ALTER TABLE public.spaces
ADD COLUMN is_personal BOOLEAN NOT NULL DEFAULT false;

UPDATE public.spaces
SET is_personal = true
WHERE name = 'Personal';

CREATE UNIQUE INDEX idx_one_personal_space_per_owner
ON public.spaces(owner_id)
WHERE is_personal = true;