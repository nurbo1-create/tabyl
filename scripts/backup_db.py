"""Tabyl: SQLite базасы мен фото файлдарының резервтік көшірмесі және қалпына келтіру (НФТ-07, #42).

Тек стандартты Python кітапханасы қолданылады, сондықтан скрипт хостта да, backend
контейнерінің ішінде де жұмыс істейді.

    # көшірме: бір .tar.gz файл (tabyl.sqlite3 + media/ + manifest.json)
    python scripts/backup_db.py backup --db data/tabyl.sqlite3 --media media --out backups

    # қалпына келтіру: база мен фотоны архивтен орнына қояды
    python scripts/backup_db.py restore --archive backups/tabyl-...tar.gz \
        --db data/tabyl.sqlite3 --media media

    # архивті ашпай тексеру: хабарландыру мен фото саны
    python scripts/backup_db.py verify --archive backups/tabyl-...tar.gz

База `sqlite3.Connection.backup` арқылы көшіріледі: backend жұмыс істеп тұрса да көшірме
бүтін болады. Қалпына келтіру алдында backend тоқтатылуы керек.
"""

from __future__ import annotations

import argparse
import io
import json
import shutil
import sqlite3
import sys
import tarfile
import tempfile
import time
from contextlib import closing
from datetime import UTC, datetime
from pathlib import Path

DB_NAME = "tabyl.sqlite3"
MANIFEST = "manifest.json"


def _counts(db_path: Path) -> dict[str, int]:
    with closing(sqlite3.connect(db_path)) as conn:
        return {
            table: conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
            for table in ("users", "listings")
        }


def backup(db: Path, media: Path, out: Path) -> Path:
    if not db.is_file():
        sys.exit(f"База табылмады: {db}")
    out.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(UTC).strftime("%Y%m%dT%H%M%SZ")
    archive = out / f"tabyl-{stamp}.tar.gz"
    with tempfile.TemporaryDirectory() as tmp:
        snapshot = Path(tmp) / DB_NAME
        with closing(sqlite3.connect(db)) as src, closing(sqlite3.connect(snapshot)) as dst:
            src.backup(dst)
        photos = (
            sorted(p for p in media.rglob("*") if p.is_file()) if media.is_dir() else []
        )
        manifest = {
            "created_utc": stamp,
            "counts": _counts(snapshot),
            "photos": len(photos),
        }
        with tarfile.open(archive, "w:gz") as tar:
            tar.add(snapshot, arcname=DB_NAME)
            for photo in photos:
                tar.add(photo, arcname=f"media/{photo.relative_to(media).as_posix()}")
            data = json.dumps(manifest, ensure_ascii=False, indent=2).encode()
            info = tarfile.TarInfo(MANIFEST)
            info.size = len(data)
            tar.addfile(info, io.BytesIO(data))
    print(f"Көшірме: {archive} ({archive.stat().st_size} байт), {json.dumps(manifest)}")
    return archive


def _read_manifest(tar: tarfile.TarFile) -> dict:
    member = tar.extractfile(MANIFEST)
    if member is None:
        sys.exit("Архивте manifest.json жоқ")
    return json.load(member)


def verify(archive: Path) -> dict:
    if not archive.is_file():
        sys.exit(f"Архив табылмады: {archive}")
    with tarfile.open(archive, "r:gz") as tar:
        manifest = _read_manifest(tar)
        photos = sum(
            1 for m in tar.getmembers() if m.isfile() and m.name.startswith("media/")
        )
    if photos != manifest["photos"]:
        sys.exit(
            f"Фото саны сәйкес емес: архивте {photos}, manifest-те {manifest['photos']}"
        )
    print(f"Архив дұрыс: {json.dumps(manifest)}")
    return manifest


def restore(archive: Path, db: Path, media: Path) -> None:
    started = time.perf_counter()
    manifest = verify(archive)
    with tempfile.TemporaryDirectory() as tmp, tarfile.open(archive, "r:gz") as tar:
        tar.extractall(tmp, filter="data")
        db.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(Path(tmp) / DB_NAME, db)
        media.mkdir(parents=True, exist_ok=True)
        extracted = Path(tmp) / "media"
        if extracted.is_dir():
            shutil.copytree(extracted, media, dirs_exist_ok=True)
    counts = _counts(db)
    if counts != manifest["counts"]:
        sys.exit(
            f"Қалпына келтірілген база сәйкес емес: {counts} != {manifest['counts']}"
        )
    elapsed = time.perf_counter() - started
    print(f"Қалпына келтірілді: {counts}, фото {manifest['photos']}, {elapsed:.2f} с")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = parser.add_subparsers(dest="command", required=True)
    b = sub.add_parser("backup")
    b.add_argument("--db", type=Path, required=True)
    b.add_argument("--media", type=Path, required=True)
    b.add_argument("--out", type=Path, default=Path("backups"))
    r = sub.add_parser("restore")
    r.add_argument("--archive", type=Path, required=True)
    r.add_argument("--db", type=Path, required=True)
    r.add_argument("--media", type=Path, required=True)
    v = sub.add_parser("verify")
    v.add_argument("--archive", type=Path, required=True)
    args = parser.parse_args()
    if args.command == "backup":
        backup(args.db, args.media, args.out)
    elif args.command == "restore":
        restore(args.archive, args.db, args.media)
    else:
        verify(args.archive)


if __name__ == "__main__":
    main()
