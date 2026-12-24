from contextlib import contextmanager

from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from core import config

pool = ConnectionPool(
    kwargs={
        "host": config.DB_HOST,
        "port": config.DB_PORT,
        "dbname": config.DB_NAME,
        "user": config.DB_USER,
        "password": config.DB_PASSWORD,
        "sslmode": config.DB_SSLMODE,
        "row_factory": dict_row,
        "connect_timeout": 5,
        "prepare_threshold": None,
    },
    min_size=1,
    max_size=5,
    timeout=5,
    open=False,
)


@contextmanager
def get_connection():
    with pool.connection() as conn:
        conn.execute("SET LOCAL statement_timeout = '10s';")
        conn.execute("SET LOCAL lock_timeout = '3s';")

        yield conn


def check_database() -> None:
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("SET LOCAL statement_timeout = '2s';")
            cursor.execute("SELECT 1;")
            cursor.fetchone()
