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
migration creates `users`, `sessions`, and `listings`. The API uses its in-memory
store until the SQLite repositories are wired into it.

The SQLite revision initializes a new file. Existing PostgreSQL databases are
separate, and moving their records requires a data migration. Run
`python -m alembic downgrade base` only on a disposable SQLite database because
it drops the application tables and their records.
