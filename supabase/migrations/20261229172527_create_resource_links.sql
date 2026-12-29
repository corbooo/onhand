CREATE TABLE public.resource_links (
    space_id uuid NOT NULL,
    list_id uuid NOT NULL,
    inventory_id uuid NOT NULL,

    PRIMARY KEY (list_id, inventory_id),

    FOREIGN KEY (space_id, list_id)
        REFERENCES public.lists (space_id, id)
        ON DELETE CASCADE,

    FOREIGN KEY (space_id, inventory_id)
        REFERENCES public.inventories (space_id, id)
        ON DELETE CASCADE
);


CREATE INDEX resource_links_inventory_id_idx
ON public.resource_links (inventory_id);


ALTER TABLE public.resource_links
ENABLE ROW LEVEL SECURITY;


REVOKE ALL PRIVILEGES ON TABLE public.resource_links
FROM PUBLIC, anon, authenticated;


-- Preserve existing resource connections.

INSERT INTO public.resource_links (space_id, list_id, inventory_id)
SELECT space_id, linked_list_id, id
FROM public.inventories
WHERE linked_list_id IS NOT NULL;


-- Verify that every existing connection was preserved.

DO $$
BEGIN
    IF EXISTS (
        SELECT space_id, linked_list_id, id
        FROM public.inventories
        WHERE linked_list_id IS NOT NULL

        EXCEPT

        SELECT space_id, list_id, inventory_id
        FROM public.resource_links
    ) THEN
        RAISE EXCEPTION
            'Resource link migration failed: existing connection missing';
    END IF;
END;
$$;