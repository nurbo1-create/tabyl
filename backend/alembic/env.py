"""Run migrations with the backend's environment and local .env conventions."""

from pydantic import SecretStr
from sqlalchemy import create_engine, make_url, pool

from alembic import context
from app.core.config import Settings
from app.models import Base


class MigrationSettings(Settings):
    database_url: SecretStr


url = make_url(MigrationSettings().database_url.get_secret_value())
if url.drivername != "postgresql+psycopg":
    raise ValueError("TABYL_DATABASE_URL must use postgresql+psycopg")

if context.is_offline_mode():
    context.configure(url=url, target_metadata=Base.metadata, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()
else:
    engine = create_engine(url, poolclass=pool.NullPool)
    with engine.connect() as connection:
        context.configure(connection=connection, target_metadata=Base.metadata)
        with context.begin_transaction():
            context.run_migrations()
