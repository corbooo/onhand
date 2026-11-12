from fastapi import FastAPI, HTTPException, Depends
from psycopg.errors import ForeignKeyViolation
from pydantic import BaseModel, Field
from database import get_connection
from uuid import UUID
from auth import get_current_user_id


app = FastAPI(title="onhand API")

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
    purchased: bool

class ListDetailResponse(ListResponse):
    items: list[ListItemResponse]

class ListCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)

class ListItemCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    quantity: str = Field(default="", max_length=100)

class ListItemUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    quantity: str | None = Field(default=None, max_length=100)
    purchased: bool | None = None

@app.get("/health")
def health():
    return {"status": "ok"}

@app.get("/dev/items")
def get_items():
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT
                    s.name AS space,
                    l.name AS list,
                    i.name AS item,
                    i.quantity,
                    i.purchased
                FROM public.list_items AS i
                JOIN public.lists AS l ON i.list_id = l.id
                JOIN public.spaces AS s ON l.space_id = s.id
            """)

            return cursor.fetchall()

@app.get("/dev/lists")
def get_lists():
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                SELECT
                    l.id,
                    l.space_id,
                    l.name,
                    s.name AS space_name
                FROM public.lists as l
                JOIN public.spaces AS s ON l.space_id = s.id
                ORDER BY l.created_at;
            """)

            return cursor.fetchall()

@app.post("/dev/lists", status_code=201)
def create_list(data: ListCreate):
    name = data.name.strip()

    if not name:
        raise HTTPException(status_code=422, detail="Name cannot be blank")

    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                INSERT INTO public.lists (space_id, name)
                VALUES (%s, %s)
                RETURNING id, space_id, name;
            """, (data.space_id, name))

            return cursor.fetchone()

@app.patch("/dev/lists/{list_id}")
def update_list(list_id: UUID, data: ListUpdate):
    name = data.name.strip()

    if not name:
        raise HTTPException(status_code=422, detail="Name cannot be blank")

    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("""
                UPDATE public.lists
                SET name = %s
                WHERE id = %s
                RETURNING id, space_id, name;
            """, (name, list_id))

            updated_list = cursor.fetchone()

            if updated_list is None:
                raise HTTPException(status_code=404, detail="List not found")

            return updated_list

@app.delete("/dev/lists/{list_id}", status_code=204)
def delete_list(list_id: UUID):
    try:
        with get_connection() as conn:
            with conn.cursor() as cursor:
                cursor.execute("""
                    DELETE FROM public.lists
                    WHERE id = %s
                    RETURNING id;
                """, (list_id,))

                if cursor.fetchone() is None:
                    raise HTTPException(status_code=404, detail="List not found")

    except ForeignKeyViolation:
        raise HTTPException(status_code=409, detail="Cannot delete a list containing items")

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
def delete_shopping_list(list_id: UUID, user_id: UUID = Depends(get_current_user_id),):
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
                SELECT l.id, l.space_id, l.name
                FROM public.lists AS l
                JOIN public.spaces AS s ON l.space_id = s.id
                WHERE l.id = %s AND s.owner_id = %s;
            """, (list_id, user_id))

            shopping_list = cursor.fetchone()

            if shopping_list is None:
                raise HTTPException(status_code=404, detail="List not found")

            cursor.execute("""
                SELECT id, name, quantity, purchased
                FROM public.list_items
                WHERE list_id = %s
                ORDER BY created_at, id;
            """, (list_id,))

            items = cursor.fetchall()

            return {**shopping_list, "items": items}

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
                RETURNING id, name, quantity, purchased;
            """, (name, data.quantity.strip(), list_id, user_id))

            new_item = cursor.fetchone()

            if new_item is None:
                raise HTTPException(status_code=404, detail="List not found")

            return new_item

@app.patch("/lists/{list_id}/items/{item_id}", response_model=ListItemResponse)
def update_list_item(list_id: UUID, item_id: UUID, data: ListItemUpdate, user_id: UUID = Depends(get_current_user_id)):
    if (data.name is None and data.quantity is None and data.purchased is None):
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
                    purchased = COALESCE(%s, i.purchased)
                FROM public.lists AS l
                JOIN public.spaces AS s ON l.space_id = s.id
                WHERE i.id = %s
                    AND i.list_id = l.id
                    AND l.id = %s
                    AND s.owner_id = %s
                RETURNING i.id, i.name, i.quantity, i.purchased;
            """, (name, quantity, data.purchased, item_id, list_id, user_id))

            updated_item = cursor.fetchone()

            if updated_item is None:
                raise HTTPException(status_code=404, detail="Item not found")

            return updated_item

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