"""Run migrations with the backend's environment and local .env conventions."""

from sqlalchemy import create_engine, make_url, pool

from alembic import context
from app.core.config import Settings
from app.models import Base

url = make_url(Settings().database_url)
if url.drivername not in {"sqlite", "sqlite+pysqlite"}:
    raise ValueError("TABYL_DATABASE_URL must use sqlite or sqlite+pysqlite")
if url.database in {None, "", ":memory:"}:
    raise ValueError("Alembic migrations require a SQLite database file")

if context.is_offline_mode():
    context.configure(
        url=url, target_metadata=Base.metadata, literal_binds=True, render_as_batch=True
    )
    with context.begin_transaction():
        context.run_migrations()
else:
    engine = create_engine(url, poolclass=pool.NullPool)
    with engine.connect() as connection:
        connection.exec_driver_sql("PRAGMA foreign_keys=ON")
        connection.commit()
        context.configure(
            connection=connection, target_metadata=Base.metadata, render_as_batch=True
        )
        with context.begin_transaction():
            context.run_migrations()
