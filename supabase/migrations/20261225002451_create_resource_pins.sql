CREATE TABLE public.resource_pins (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    list_id uuid REFERENCES public.lists(id) ON DELETE CASCADE,
    inventory_id uuid REFERENCES public.inventories(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),

    CHECK (num_nonnulls(list_id, inventory_id) = 1),
    UNIQUE (list_id, user_id),
    UNIQUE (inventory_id, user_id)
);

CREATE INDEX resource_pins_user_id_idx
ON public.resource_pins (user_id);

ALTER TABLE public.resource_pins
ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.resource_pins
FROM PUBLIC, anon, authenticated;