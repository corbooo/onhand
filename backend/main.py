from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from psycopg.errors import ForeignKeyViolation
from pydantic import BaseModel, Field
from database import get_connection
from uuid import UUID
from auth import get_current_user_id

app = FastAPI(title="onhand API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:8081", "http://127.0.0.1:8081",],
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

class ListCreate(BaseModel):
    space_id: UUID
    name: str = Field(min_length=1, max_length=100)

class ListUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=100)

class SpaceResponse(BaseModel):
    id: UUID
    name: str
    is_personal: bool

class ListResponse(BaseModel): 
    id: UUID
    space_id: UUID
    name: str

class ListItemResponse(BaseModel):
    id: UUID
    name: str
    quantity: str
    checked: bool

class ListDetailResponse(ListResponse):
    space_name: str
    items: list[ListItemResponse]

class ListCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)

class ListItemCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    quantity: str = Field(default="", max_length=100)

class ListItemUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    quantity: str | None = Field(default=None, max_length=100)
    checked: bool | None = None

class InventoryResponse(BaseModel):
    id: UUID
    space_id: UUID
    name: str

class InventoryCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)

class InventoryUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=100)

class InventoryItemResponse(BaseModel):
    id: UUID
    name: str
    quantity: float | None
    unit: str | None
    low_stock_threshold: float | None

class InventoryDetailResponse(InventoryResponse):
    space_name: str
    items: list[InventoryItemResponse]

class InventoryItemCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    quantity: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    unit: str | None = Field(default=None, max_length=50)
    low_stock_threshold: float | None = Field(default=None, ge=0, allow_inf_nan=False)

class InventoryItemUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    quantity: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    unit: str | None = Field(default=None, max_length=50)
    low_stock_threshold: float | None = Field(default=None, ge=0, allow_inf_nan=False)

class InventoryItemReorder(BaseModel):
    item_ids: list[UUID]

@app.get("/health")
def health():
    return {"status": "ok"}

@app.get("/me")
def get_me(user_id: UUID = Depends(get_current_user_id)):
    return {"user_id": user_id}

@app.get("/spaces", response_model=list[SpaceResponse])
def get_spaces(user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT id, name, is_personal
                FROM public.spaces
                WHERE owner_id = %s
                ORDER BY is_personal DESC, created_at;
            """, (user_id,))

            return cursor.fetchall()

@app.get("/spaces/{space_id}/lists", response_model=list[ListResponse])
def get_space_lists(space_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT id
                FROM public.spaces
                WHERE id = %s AND owner_id = %s;
            """, (space_id, user_id))

            if cursor.fetchone() is None:
                raise HTTPException(status_code=404, detail="Space not found")

            cursor.execute("""
                SELECT id, space_id, name
                FROM public.lists
                WHERE space_id = %s
                ORDER BY created_at;
            """, (space_id,))

            return cursor.fetchall()

@app.post("/spaces/{space_id}/lists", response_model=ListResponse, status_code=201)
def create_space_list(space_id: UUID, data: ListCreateRequest, user_id: UUID = Depends(get_current_user_id)):
    name = data.name.strip()

    if not name:
        raise HTTPException(status_code=422, detail="Name cannot be blank")

    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                INSERT INTO public.lists (space_id, name)
                SELECT id, %s
                FROM public.spaces
                WHERE id = %s AND owner_id = %s
                RETURNING id, space_id, name;
            """, (name, space_id, user_id))

            new_list = cursor.fetchone()

            if new_list is None:
                raise HTTPException(status_code=404, detail="Space not found")

            return new_list

@app.patch("/lists/{list_id}", response_model=ListResponse)
def rename_list(list_id: UUID, data: ListUpdate, user_id: UUID = Depends(get_current_user_id)):
    name = data.name.strip()

    if not name:
        raise HTTPException(status_code=422, detail="Name cannot be blank")

    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                UPDATE public.lists AS l
                SET name = %s
                FROM public.spaces AS s
                WHERE l.id = %s
                    AND l.space_id = s.id
                    AND s.owner_id = %s
                RETURNING l.id, l.space_id, l.name;
            """, (name, list_id, user_id))

            updated_list = cursor.fetchone()

            if updated_list is None:
                raise HTTPException(status_code=404, detail="List not found")

            return updated_list

@app.delete("/lists/{list_id}", status_code=204)
def delete_list(list_id: UUID, user_id: UUID = Depends(get_current_user_id),):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT l.id
                FROM public.lists AS l
                JOIN public.spaces AS s ON l.space_id = s.id
                WHERE l.id = %s AND s.owner_id = %s
                FOR UPDATE OF l;
            """, (list_id, user_id))

            if cursor.fetchone() is None:
                raise HTTPException(status_code=404, detail="List not found")

            cursor.execute("""
                DELETE FROM public.list_items
                WHERE list_id = %s;
            """, (list_id,))

            cursor.execute("""
                DELETE FROM public.lists
                WHERE id = %s;
            """, (list_id,))

@app.get("/lists/{list_id}", response_model=ListDetailResponse)
def get_list_detail( list_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT l.id, l.space_id, l.name, s.name AS space_name
                FROM public.lists AS l
                JOIN public.spaces AS s ON l.space_id = s.id
                WHERE l.id = %s AND s.owner_id = %s;
            """, (list_id, user_id))

            list_record = cursor.fetchone()

            if list_record is None:
                raise HTTPException(status_code=404, detail="List not found")

            cursor.execute("""
                SELECT id, name, quantity, checked
                FROM public.list_items
                WHERE list_id = %s
                ORDER BY created_at, id;
            """, (list_id,))

            items = cursor.fetchall()

            return {**list_record, "items": items}

@app.post("/lists/{list_id}/items", response_model=ListItemResponse)
def create_list_item(list_id: UUID, data: ListItemCreateRequest, user_id: UUID = Depends(get_current_user_id)):
    name = data.name.strip()

    if not name:
        raise HTTPException(status_code=422, detail="Name cannot be blank")

    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                INSERT INTO public.list_items (list_id, name, quantity)
                SELECT l.id, %s, %s
                FROM public.lists AS l
                JOIN public.spaces AS s ON l.space_id = s.id
                WHERE l.id = %s AND s.owner_id = %s
                RETURNING id, name, quantity, checked;
            """, (name, data.quantity.strip(), list_id, user_id))

            new_item = cursor.fetchone()

            if new_item is None:
                raise HTTPException(status_code=404, detail="List not found")

            return new_item

@app.patch("/lists/{list_id}/items/{item_id}", response_model=ListItemResponse)
def update_list_item(list_id: UUID, item_id: UUID, data: ListItemUpdate, user_id: UUID = Depends(get_current_user_id)):
    if (data.name is None and data.quantity is None and data.checked is None):
        raise HTTPException(status_code=422, detail="No fields to update")

    name = data.name.strip() if data.name is not None else None
    quantity = data.quantity.strip() if data.quantity is not None else None

    if name is not None and not name:
        raise HTTPException(status_code=422, detail="Name cannot be blank")
    
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                UPDATE public.list_items AS i
                SET name = COALESCE(%s, i.name),
                    quantity = COALESCE(%s, i.quantity),
                    checked = COALESCE(%s, i.checked)
                FROM public.lists AS l
                JOIN public.spaces AS s ON l.space_id = s.id
                WHERE i.id = %s
                    AND i.list_id = l.id
                    AND l.id = %s
                    AND s.owner_id = %s
                RETURNING i.id, i.name, i.quantity, i.checked;
            """, (name, quantity, data.checked, item_id, list_id, user_id))

            updated_item = cursor.fetchone()

            if updated_item is None:
                raise HTTPException(status_code=404, detail="Item not found")

            return updated_item

@app.delete("/lists/{list_id}/items/checked", response_model=list[UUID])
def delete_checked_items(list_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT l.id
                FROM public.lists AS l
                JOIN public.spaces AS s ON l.space_id = s.id
                WHERE l.id = %s AND s.owner_id = %s
            """, (list_id, user_id))

            if cursor.fetchone() is None:
                raise HTTPException(status_code=404, detail="List not found")

            cursor.execute("""
                DELETE FROM public.list_items AS i
                USING public.lists as l, public.spaces as s
                WHERE i.list_id = l.id
                    AND l.space_id = s.id
                    AND l.id = %s
                    AND s.owner_id = %s
                    AND i.checked = true
                RETURNING i.id
            """, (list_id, user_id))

            return [row["id"] for row in cursor.fetchall()]

@app.delete("/lists/{list_id}/items/{item_id}", status_code=204)
def delete_list_item(list_id: UUID, item_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                DELETE FROM public.list_items AS i
                USING public.lists AS l, public.spaces AS s
                WHERE i.id = %s
                    AND i.list_id = l.id
                    AND l.space_id = s.id
                    AND l.id = %s
                    AND s.owner_id = %s
                RETURNING i.id;
            """, (item_id, list_id, user_id))

            if cursor.fetchone() is None:
                raise HTTPException(status_code=404, detail="Item not found")

@app.get("/spaces/{space_id}/inventories", response_model=list[InventoryResponse])
def get_space_inventories(space_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT id
                FROM public.spaces
                WHERE id = %s AND owner_id = %s;
            """, (space_id, user_id))

            if cursor.fetchone() is None:
                raise HTTPException(status_code=404, detail="Space not found")

            cursor.execute("""
                SELECT id, space_id, name
                FROM public.inventories
                WHERE space_id = %s
                ORDER BY created_at, id;
            """, (space_id,))

            return cursor.fetchall()

@app.post("/spaces/{space_id}/inventories", response_model=InventoryResponse, status_code=201)
def create_space_inventory(space_id: UUID, data: InventoryCreateRequest, user_id: UUID = Depends(get_current_user_id)):
    name = data.name.strip()

    if not name:
        raise HTTPException(status_code=422, detail="Name cannot be blank")

    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                INSERT INTO public.inventories (space_id, name)
                SELECT id, %s
                FROM public.spaces
                WHERE id = %s AND owner_id = %s
                RETURNING id, space_id, name;
            """, (name, space_id, user_id))

            new_inventory = cursor.fetchone()

            if new_inventory is None:
                raise HTTPException(status_code=404, detail="Space not found")

            return new_inventory

def lock_owned_inventory(cursor, inventory_id: UUID, user_id: UUID):
    cursor.execute("""
        SELECT i.id
        FROM public.inventories AS i
        JOIN public.spaces AS s ON i.space_id = s.id
        WHERE i.id = %s AND s.owner_id = %s
        FOR UPDATE OF i;
    """, [inventory_id, user_id])

    if cursor.fetchone() is None:
        raise HTTPException(status_code=404, detail="Inventory not found")

@app.get("/inventories/{inventory_id}", response_model=InventoryDetailResponse)
def get_inventory_detail(inventory_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT i.id, i.space_id, i.name, s.name AS space_name
                FROM public.inventories AS i
                JOIN public.spaces AS s ON i.space_id = s.id
                WHERE i.id = %s AND s.owner_id = %s;
            """, (inventory_id, user_id))

            inventory = cursor.fetchone()

            if inventory is None:
                raise HTTPException(status_code=404, detail="Inventory not found")

            cursor.execute("""
                SELECT id, name, quantity, unit, low_stock_threshold
                FROM public.inventory_items
                WHERE inventory_id = %s
                ORDER BY position NULLS LAST, created_at, id;
            """, (inventory_id,))

            return {**inventory, "items": cursor.fetchall()}

@app.patch("/inventories/{inventory_id}", response_model=InventoryResponse)
def rename_inventory(inventory_id: UUID, data: InventoryUpdate, user_id: UUID = Depends(get_current_user_id)):
    name = data.name.strip()

    if not name:
        raise HTTPException(status_code=422, detail="Name cannot be blank")

    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                UPDATE public.inventories AS i
                SET name = %s
                FROM public.spaces AS s
                WHERE i.id = %s
                    AND i.space_id = s.id
                    AND s.owner_id = %s
                RETURNING i.id, i.space_id, i.name
            """, (name, inventory_id, user_id))

            updated_inventory = cursor.fetchone()

            if updated_inventory is None:
                raise HTTPException(status_code=404, detail="Inventory not found")

            return updated_inventory

@app.delete("/inventories/{inventory_id}", status_code=204)
def delete_inventory(inventory_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_owned_inventory(cursor, inventory_id, user_id)

            cursor.execute("""
                DELETE FROM public.inventory_items
                WHERE inventory_id = %s;
            """, (inventory_id,))

            cursor.execute("""
                DELETE FROM public.inventories
                WHERE id = %s;
            """, (inventory_id,))

@app.post("/inventories/{inventory_id}/items", response_model=InventoryItemResponse, status_code=201)
def create_inventory_item(inventory_id: UUID, data: InventoryItemCreateRequest, user_id: UUID = Depends(get_current_user_id)):
    name = data.name.strip()
    unit = data.unit.strip() or None if data.unit is not None else None

    if not name:
        raise HTTPException(status_code=422, detail="Name cannot be blank")

    if data.low_stock_threshold is not None and data.quantity is None:
        raise HTTPException(status_code=422, detail="A low-stock threshold requires a quantity")

    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_owned_inventory(cursor, inventory_id, user_id)

            cursor.execute("""
                WITH pending_items AS (
                    SELECT id,
                        (
                            SELECT COALESCE(MAX(position), -1)
                            FROM public.inventory_items
                            WHERE inventory_id = %s
                        ) + ROW_NUMBER() OVER (
                            ORDER BY created_at, id
                        ) AS new_position
                    FROM public.inventory_items
                    WHERE inventory_id = %s
                        AND position IS NULL
                )
                UPDATE public.inventory_items AS item
                SET position = pending_items.new_position
                FROM pending_items
                WHERE item.id = pending_items.id;
            """, [inventory_id, inventory_id])

            cursor.execute("""
                INSERT INTO public.inventory_items
                    (inventory_id, name, quantity, unit, low_stock_threshold, position)
                VALUES (
                    %s, %s, %s, %s, %s,
                    (
                        SELECT COALESCE(MAX(position), -1) + 1
                        FROM public.inventory_items
                        WHERE inventory_id = %s
                    )
                )
                RETURNING id, name, quantity, unit, low_stock_threshold;
            """, (inventory_id, name, data.quantity, unit, data.low_stock_threshold, inventory_id))

            return cursor.fetchone()

@app.patch("/inventories/{inventory_id}/items/reorder", status_code=204)
def reorder_inventory_items(inventory_id: UUID, data: InventoryItemReorder, user_id: UUID = Depends(get_current_user_id)):
    if len(data.item_ids) != len(set(data.item_ids)):
        raise HTTPException(status_code=422, detail="Duplicate item IDs")

    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_owned_inventory(cursor, inventory_id, user_id)

            cursor.execute("""
                SELECT id
                FROM public.inventory_items
                WHERE inventory_id = %s;
            """, (inventory_id,))

            existing_ids = {row["id"] for row in cursor.fetchall()}

            if existing_ids != set(data.item_ids):
                raise HTTPException(status_code=409, detail="Inventory items have changed. Refresh and try again.")

            cursor.execute("""
                UPDATE public.inventory_items AS item
                SET position = ordered.new_position - 1
                FROM unnest(%s::uuid[]) WITH ORDINALITY
                    AS ordered(id, new_position)
                WHERE item.id = ordered.id
                    AND item.inventory_id = %s;
            """, (data.item_ids, inventory_id))

@app.patch("/inventories/{inventory_id}/items/{item_id}", response_model=InventoryItemResponse)
def update_inventory_item(inventory_id: UUID, item_id: UUID, data: InventoryItemUpdate, user_id: UUID = Depends(get_current_user_id)):
    changes = data.model_dump(exclude_unset=True)

    if not changes:
        raise HTTPException(status_code=422, detail="No fields to update")

    if "name" in changes:
        changes["name"] = (changes["name"] or "").strip()

        if not changes["name"]:
            raise HTTPException(status_code=422, detail="Name cannot be blank")

    if "unit" in changes:
        changes["unit"] = (changes["unit"] or "").strip() or None

    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT it.id, it.name, it.quantity, it.unit, it.low_stock_threshold
                FROM public.inventory_items AS it
                JOIN public.inventories AS i ON it.inventory_id = i.id
                JOIN public.spaces AS s ON i.space_id = s.id
                WHERE it.id = %s
                    AND i.id = %s
                    AND s.owner_id = %s
                FOR UPDATE OF it;
            """, (item_id, inventory_id, user_id))

            current = cursor.fetchone()

            if current is None:
                raise HTTPException(status_code=404, detail="Item not found")

            current.update(changes)

            if current["low_stock_threshold"] is not None and current["quantity"] is None:
                raise HTTPException(status_code=422, detail="A low-stock threshold requires a quantity")

            cursor.execute("""
                UPDATE public.inventory_items
                SET name = %s,
                    quantity = %s,
                    unit = %s,
                    low_stock_threshold = %s
                WHERE id = %s AND inventory_id = %s
                RETURNING id, name, quantity, unit, low_stock_threshold;
            """, (current["name"], current["quantity"], current["unit"], current["low_stock_threshold"], item_id, inventory_id))

            return cursor.fetchone()

@app.delete("/inventories/{inventory_id}/items/{item_id}", status_code=204)
def delete_inventory_item(inventory_id: UUID, item_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            lock_owned_inventory(cursor, inventory_id, user_id)

            cursor.execute("""
                DELETE FROM public.inventory_items
                WHERE id = %s AND inventory_id = %s
                RETURNING id;
            """, (item_id, inventory_id))

            if cursor.fetchone() is None:
                raise HTTPException(status_code=404, detail="Item not found")