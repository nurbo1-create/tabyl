# SQLite schema

Run the commands from `backend/` after installing the backend dependencies.

```sh
python -m pip install -e ".[dev]"
python -m alembic upgrade head
python -m alembic check
```

The default database file is `backend/tabyl.sqlite3`. To use a different file,
set `TABYL_DATABASE_URL` in the environment or in `backend/.env`, for example
`sqlite:///./another-tabyl.sqlite3`. Keep database files out of Git.

Open the file using a SQLite client such as DB Browser for SQLite. The initial
migration creates `users`, `sessions`, and `listings`. The API and Alembic use
the same `TABYL_DATABASE_URL` setting. Inside Docker, the entrypoint runs the
migration before the API starts.

The SQLite revision initializes a new file. Existing PostgreSQL databases are
separate, and moving their records requires a data migration. Run
`python -m alembic downgrade base` only on a disposable SQLite database because
it drops the application tables and their records.

## Demo data

To add a synthetic user and listing to a migrated file, run from `backend/`:

```sh
python -m app.db.seed --database-url sqlite:///./tabyl.sqlite3
```

The command inserts `user@example.com` and a sample listing with
`@example_test_contact`. The demo user gets a random password, and the command
does not create a session. Re-running it keeps existing records and edits.
If a different account already owns the sample email, the command skips the seed.

## SQLite tests

```sh
python -m pytest tests/test_db_sqlite.py
```

The tests use disposable SQLite files and cover the migration round trip, UTC,
email uniqueness, foreign keys, session hashes, search, pagination and the demo
seed. They are also included in the full `python -m pytest` run.
