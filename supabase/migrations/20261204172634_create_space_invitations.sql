CREATE TABLE public.space_invitations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    space_id uuid NOT NULL
        REFERENCES public.spaces(id) ON DELETE CASCADE,

    code_hash bytea NOT NULL UNIQUE
        CHECK (octet_length(code_hash) = 32),

    created_at timestamptz NOT NULL DEFAULT now(),

    expires_at timestamptz NOT NULL
        DEFAULT (now() + interval '24 hours'),

    redeemed_at timestamptz,

    revoked_at timestamptz,

    CHECK (expires_at > created_at),

    CHECK (redeemed_at IS NULL OR revoked_at IS NULL)
);

CREATE INDEX space_invitations_space_id_idx
    ON public.space_invitations (space_id);

ALTER TABLE public.space_invitations
    ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.space_invitations
    FROM PUBLIC, anon, authenticated;