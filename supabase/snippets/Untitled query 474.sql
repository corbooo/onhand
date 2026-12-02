SELECT
    rolname,
    has_table_privilege(
        rolname, 'public.inventory_items', 'SELECT'
    ) AS can_read,
    has_table_privilege(
        rolname, 'public.inventory_items', 'INSERT'
    ) AS can_insert,
    has_table_privilege(
        rolname, 'public.inventory_items', 'TRUNCATE'
    ) AS can_truncate
FROM pg_roles
WHERE rolname IN ('anon', 'authenticated', 'postgres');