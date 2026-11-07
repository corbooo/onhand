from fastapi import FastAPI
from database import get_connection

app = FastAPI(title="onhand API")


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