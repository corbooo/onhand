from uuid import UUID

from fastapi import HTTPException
from psycopg import sql

from core.database import get_connection
from core.permissions import RESOURCE_TABLES, SPACE_ACCESS_CONDITION, ResourceType, get_accessible_resource_space_id, lock_accessible_resource
from services.catalog import detach_catalog_component

# Match by type as well as ID because lists and inventories have separate primary keys.
PREFERENCE_MATCH = sql.SQL("""
    (r.type = 'list' AND p.list_id = r.id OR r.type = 'inventory' AND p.inventory_id = r.id)
""")


def create_resource(resource_type: ResourceType, space_id: UUID, user_id: UUID, name: str):
    table = sql.Identifier("public", RESOURCE_TABLES[resource_type])

    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                sql.SQL(
                    """
                    INSERT INTO {table} (space_id, name)
                    SELECT s.id, %s
                    FROM public.spaces AS s
                    WHERE s.id = %s AND {access}
                    RETURNING id, space_id, name;
                    """
                ).format(table=table, access=SPACE_ACCESS_CONDITION),
                (name, space_id, user_id),
            )

            resource = cursor.fetchone()

            if resource is None:
                raise HTTPException(404, "Space not found")

            return resource


def rename_resource(resource_type: ResourceType, resource_id: UUID, user_id: UUID, name: str):
    table = sql.Identifier("public", RESOURCE_TABLES[resource_type])

    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                sql.SQL(
                    """
                    UPDATE {table} AS r
                    SET name = %s
                    FROM public.spaces AS s
                    WHERE r.id = %s
                        AND r.space_id = s.id
                        AND {access}
                    RETURNING r.id, r.space_id, r.name;
                    """
                ).format(table=table, access=SPACE_ACCESS_CONDITION),
                (name, resource_id, user_id),
            )

            resource = cursor.fetchone()

            if resource is None:
                raise HTTPException(404, f"{resource_type.capitalize()} not found")

            return resource


def lock_space_resources(cursor, space_id: UUID) -> None:
    # Match, unlink and delete can affect several resources; use the same lock order.
    for table in ("lists", "inventories"):
        cursor.execute(
            sql.SQL("SELECT id FROM {} WHERE space_id = %s ORDER BY id FOR UPDATE").format(sql.Identifier("public", table)),
            (space_id,),
        )
        cursor.fetchall()


def lock_resource_pair(cursor, list_id: UUID, inventory_id: UUID, user_id: UUID, *, whole_space: bool = False) -> UUID:
    space_id = get_accessible_resource_space_id(cursor, "list", list_id, user_id)
    inventory_space = get_accessible_resource_space_id(cursor, "inventory", inventory_id, user_id)
    if space_id != inventory_space:
        raise HTTPException(422, "Resources must belong to the same Space")

    if whole_space:
        lock_space_resources(cursor, space_id)

    lock_accessible_resource(cursor, "list", list_id, user_id)
    lock_accessible_resource(cursor, "inventory", inventory_id, user_id)
    return space_id


def resource_graph(cursor, space_id: UUID) -> dict:
    cursor.execute("SELECT list_id, inventory_id FROM public.resource_links WHERE space_id = %s", (space_id,))
    graph = {}
    for row in cursor.fetchall():
        a, b = ("list", row["list_id"]), ("inventory", row["inventory_id"])
        graph.setdefault(a, set()).add(b)
        graph.setdefault(b, set()).add(a)
    return graph


def component(graph: dict, start: tuple) -> set:
    visited = set()
    pending = [start]
    while pending:
        node = pending.pop()
        if node not in visited:
            visited.add(node)
            pending.extend(graph.get(node, ()))
    return visited


def detach_component(cursor, space_id: UUID, nodes: set) -> None:
    detach_catalog_component(
        cursor, space_id,
        [id for kind, id in nodes if kind == "list"],
        [id for kind, id in nodes if kind == "inventory"],
    )


def set_resource_link(list_id: UUID, inventory_id: UUID, user_id: UUID, *, linked: bool) -> None:
    with get_connection() as conn:
        with conn.cursor() as cursor:
            space_id = lock_resource_pair(cursor, list_id, inventory_id, user_id, whole_space=not linked)
            if linked:
                cursor.execute(
                    """
                    INSERT INTO public.resource_links (space_id, list_id, inventory_id)
                    VALUES (%s, %s, %s)
                    ON CONFLICT (list_id, inventory_id) DO NOTHING;
                    """,
                    (space_id, list_id, inventory_id),
                )
                return

            cursor.execute(
                "DELETE FROM public.resource_links WHERE list_id = %s AND inventory_id = %s",
                (list_id, inventory_id),
            )
            if cursor.rowcount:
                nodes = component(resource_graph(cursor, space_id), ("inventory", inventory_id))
                if ("list", list_id) not in nodes:
                    detach_component(cursor, space_id, nodes)


def delete_resource(resource_type: ResourceType, resource_id: UUID, user_id: UUID) -> None:
    table = sql.Identifier("public", RESOURCE_TABLES[resource_type])
    with get_connection() as conn:
        with conn.cursor() as cursor:
            space_id = get_accessible_resource_space_id(cursor, resource_type, resource_id, user_id)
            lock_space_resources(cursor, space_id)
            lock_accessible_resource(cursor, resource_type, resource_id, user_id)
            neighbors = resource_graph(cursor, space_id).get((resource_type, resource_id), set())
            cursor.execute(sql.SQL("DELETE FROM {} WHERE id = %s").format(table), (resource_id,))

            graph = resource_graph(cursor, space_id)
            seen = set()
            for neighbor in sorted(neighbors):
                if neighbor in seen:
                    continue
                nodes = component(graph, neighbor)
                if seen:
                    detach_component(cursor, space_id, nodes)
                seen.update(nodes)
