import config

import psycopg
from psycopg.rows import dict_row


def get_connection():
    return psycopg.connect(
        host=config.DB_HOST,
        port=config.DB_PORT,
        dbname=config.DB_NAME,
        user=config.DB_USER,
        password=config.DB_PASSWORD,
        sslmode="require",
        row_factory=dict_row,
        connect_timeout=5,
    )
