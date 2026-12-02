from __future__ import annotations

from django.db import connection

PHOTO_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS accounts_providerprofile_photo_store (
    provider_profile_id BIGINT PRIMARY KEY
        REFERENCES accounts_providerprofile(id) ON DELETE CASCADE,
    content BYTEA NOT NULL,
    content_type VARCHAR(120) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
"""

PHOTO_TABLE_INDEX_SQL = """
CREATE INDEX IF NOT EXISTS idx_providerprofile_photo_store_updated_at
ON accounts_providerprofile_photo_store(updated_at);
"""

_PHOTO_TABLE_READY = False


def ensure_photo_store_table():
    global _PHOTO_TABLE_READY
    existing_tables = set(connection.introspection.table_names())
    if _PHOTO_TABLE_READY and "accounts_providerprofile_photo_store" in existing_tables:
        return
    table_sql = PHOTO_TABLE_SQL
    index_sql = PHOTO_TABLE_INDEX_SQL
    if connection.vendor == "sqlite":
        table_sql = """
        CREATE TABLE IF NOT EXISTS accounts_providerprofile_photo_store (
            provider_profile_id INTEGER PRIMARY KEY
                REFERENCES accounts_providerprofile(id) ON DELETE CASCADE,
            content BLOB NOT NULL,
            content_type VARCHAR(120) NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        """
        index_sql = """
        CREATE INDEX IF NOT EXISTS idx_providerprofile_photo_store_updated_at
        ON accounts_providerprofile_photo_store(updated_at);
        """
    with connection.cursor() as cursor:
        cursor.execute(table_sql)
        cursor.execute(index_sql)
    _PHOTO_TABLE_READY = True


def upsert_provider_photo(*, provider_profile_id: int, content: bytes, content_type: str):
    ensure_photo_store_table()
    upsert_sql = """
        INSERT INTO accounts_providerprofile_photo_store (provider_profile_id, content, content_type)
        VALUES (%s, %s, %s)
        ON CONFLICT (provider_profile_id)
        DO UPDATE SET
            content = EXCLUDED.content,
            content_type = EXCLUDED.content_type,
            updated_at = NOW()
    """
    if connection.vendor == "sqlite":
        upsert_sql = """
            INSERT INTO accounts_providerprofile_photo_store (provider_profile_id, content, content_type)
            VALUES (%s, %s, %s)
            ON CONFLICT (provider_profile_id)
            DO UPDATE SET
                content = EXCLUDED.content,
                content_type = EXCLUDED.content_type,
                updated_at = CURRENT_TIMESTAMP
        """
    with connection.cursor() as cursor:
        cursor.execute(upsert_sql, [provider_profile_id, content, content_type or "application/octet-stream"])


def delete_provider_photo(*, provider_profile_id: int):
    ensure_photo_store_table()
    with connection.cursor() as cursor:
        cursor.execute(
            "DELETE FROM accounts_providerprofile_photo_store WHERE provider_profile_id = %s",
            [provider_profile_id],
        )


def get_provider_photo(*, provider_profile_id: int):
    ensure_photo_store_table()
    with connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT content, content_type
            FROM accounts_providerprofile_photo_store
            WHERE provider_profile_id = %s
            """,
            [provider_profile_id],
        )
        row = cursor.fetchone()
    if not row:
        return None
    return bytes(row[0]), str(row[1] or "application/octet-stream")
