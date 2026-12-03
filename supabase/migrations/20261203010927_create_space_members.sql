CREATE TABLE public.space_members (
    space_id uuid NOT NULL
        REFERENCES public.spaces(id) ON DELETE CASCADE,

    user_id uuid NOT NULL
        REFERENCES auth.users(id) ON DELETE CASCADE,

    created_at timestamptz NOT NULL DEFAULT now(),

    PRIMARY KEY (space_id, user_id)
);

CREATE INDEX space_members_user_id_idx
    ON public.space_members (user_id);

ALTER TABLE public.space_members
    ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.space_members
    FROM PUBLIC, anon, authenticated;