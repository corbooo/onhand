
REVOKE ALL PRIVILEGES ON TABLE
    public.spaces,
    public.lists,
    public.list_items,
    public.inventories,
    public.inventory_items,
    public.inventory_folders
FROM PUBLIC, anon, authenticated;
