"""API startup guard for SQLite (complements the persistence test in test_db_sqlite.py)."""

import pytest

from app.core.config import Settings
from app.main import create_app
from tests.conftest import make_client


def test_startup_fails_clearly_without_migrations(tmp_path) -> None:
    db = tmp_path / "empty.sqlite3"
    settings = Settings(env="development", database_url=f"sqlite:///{db.as_posix()}")

    with pytest.raises(RuntimeError, match="alembic upgrade head"):
        with make_client(create_app(settings), csrf=False):
            pass


def test_startup_ok_after_migrations(tmp_path, migrated_sqlite_template) -> None:
    import shutil

    db = tmp_path / "tabyl.sqlite3"
    shutil.copy(migrated_sqlite_template, db)
    settings = Settings(
        env="development", database_url=f"sqlite:///{db.as_posix()}", media_dir=tmp_path / "m"
    )

    with make_client(create_app(settings)) as client:
        assert client.get("/health").status_code == 200
