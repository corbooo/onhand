from contextlib import contextmanager
from time import perf_counter

from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

import config

pool = ConnectionPool(
    kwargs={
        "host": config.DB_HOST,
        "port": config.DB_PORT,
        "dbname": config.DB_NAME,
        "user": config.DB_USER,
        "password": config.DB_PASSWORD,
        "sslmode": "require",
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
    start = perf_counter()

    with pool.connection() as conn:
        print(
            f"DB checkout | "
            f"{(perf_counter() - start) * 1000:.1f} ms"
        )

        yield conn