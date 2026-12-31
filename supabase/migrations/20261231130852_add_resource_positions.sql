CREATE TABLE public.resource_positions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES auth.users(id) ON DELETE CASCADE,

    list_id UUID
        REFERENCES public.lists(id) ON DELETE CASCADE,

    inventory_id UUID
        REFERENCES public.inventories(id) ON DELETE CASCADE,

    position INTEGER NOT NULL CHECK (position >= 0),

    CONSTRAINT resource_positions_one_resource
        CHECK (num_nonnulls(list_id, inventory_id) = 1),

    CONSTRAINT resource_positions_unique_list
        UNIQUE (user_id, list_id),

    CONSTRAINT resource_positions_unique_inventory
        UNIQUE (user_id, inventory_id)
);

ALTER TABLE public.resource_positions
    ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.resource_positions
    FROM anon, authenticated;