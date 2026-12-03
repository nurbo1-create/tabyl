"""Synthetic demo catalog for Tabyl (Lab 11: test data generator with a fixed seed).

Fills an empty, migrated SQLite database with ~70 realistic listings so the catalog,
filters and Smart Matching can be shown right after ``docker compose up``:

* 8 demo accounts ``demo1@example.com`` … ``demo8@example.com``, password ``Demo12345!``;
* every category, both types, 6 cities, all colours, event dates over the last 60 days;
* 12 deliberately matching LOST/FOUND pairs (same category, colour, city, close dates);
* a photo for about 2/3 of listings: a free stock photo of the same item and colour from
  ``demo_photos/`` (Unsplash/Pexels licences, sources in ``demo_photos/SOURCES.md``; no people),
  or a simple drawn picture when that photo is missing.

Everything is invented: no real names, phones or e-mails. ``random.Random(42)``
makes every run produce the same catalog; dates are counted back from today so the
date filters always have recent data.

Run inside the backend container or a venv, after ``alembic upgrade head``::

    python -m app.db.demo_data --database-url sqlite:///./tabyl.sqlite3 --if-empty
"""

import argparse
import io
import random
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from uuid import UUID

from PIL import Image, ImageDraw
from sqlalchemy import func, select

from app.core.auth import hash_password
from app.core.config import get_settings
from app.db import SQLiteStore, _create_sqlite_engine
from app.models import Listing
from app.services.storage import ListingRecord, UserRecord

SEED = 42
DEMO_PASSWORD = "Demo12345!"
USERS = 8
DAYS_BACK = 60
KZ = timedelta(hours=5)

CITIES: dict[str, list[str]] = {
    "Астана": [
        "ЕНУ, 3-корпус",
        "Хан Шатыр маңы",
        "Байтерек аялдамасы",
        "Mega Silk Way",
        "№12 автобус",
    ],
    "Алматы": ["Арбат", "Мега Альмати", "Метро «Абай»", "КБТУ", "№92 автобус"],
    "Шымкент": ["Орталық базар", "Тәуелсіздік саябағы", "Шымкент Плаза"],
    "Қарағанды": ["Сити Молл", "Бұқар жырау даңғылы", "ҚарМУ"],
    "Ақтөбе": ["Керуен", "Әбілқайыр хан даңғылы"],
    "Павлодар": ["Батыр Молл", "Ертіс жағалауы"],
}

COLOR_WORDS = {
    "BLACK": ("қара", "чёрный"),
    "WHITE": ("ақ", "белый"),
    "GRAY": ("сұр", "серый"),
    "RED": ("қызыл", "красный"),
    "BLUE": ("көк", "синий"),
    "GREEN": ("жасыл", "зелёный"),
    "YELLOW": ("сары", "жёлтый"),
    "BROWN": ("қоңыр", "коричневый"),
    "OTHER": ("түрлі түсті", "разноцветный"),
}
RGB = {
    "BLACK": (40, 40, 44),
    "WHITE": (245, 245, 240),
    "GRAY": (140, 144, 150),
    "RED": (200, 50, 50),
    "BLUE": (45, 90, 180),
    "GREEN": (50, 140, 80),
    "YELLOW": (235, 195, 50),
    "BROWN": (120, 80, 50),
    "OTHER": (150, 90, 170),
}


@dataclass(frozen=True)
class Item:
    category: str
    kk: str  # Kazakh noun
    ru: str  # Russian noun
    colors: tuple[str, ...]


ITEMS = [
    Item("DOCUMENTS", "студенттік билет", "студенческий билет", ("BLUE", "GREEN")),
    Item("DOCUMENTS", "жеке куәлік", "удостоверение личности", ("BLUE",)),
    Item("DOCUMENTS", "сынақ кітапшасы", "зачётная книжка", ("BLUE", "RED", "BROWN")),
    Item("DOCUMENTS", "жүргізуші куәлігі", "водительское удостоверение", ("WHITE",)),
    Item("ELECTRONICS", "телефон", "телефон", ("BLACK", "WHITE", "BLUE")),
    Item("ELECTRONICS", "құлаққап", "наушники", ("WHITE", "BLACK")),
    Item("ELECTRONICS", "ноутбук", "ноутбук", ("GRAY", "BLACK")),
    Item("ELECTRONICS", "павербанк", "павербанк", ("BLACK", "WHITE")),
    Item("KEYS", "кілттер", "ключи", ("GRAY", "YELLOW")),
    Item("KEYS", "көлік кілті", "ключ от машины", ("BLACK",)),
    Item("CLOTHING", "куртка", "куртка", ("BLACK", "RED", "BLUE", "GREEN")),
    Item("CLOTHING", "шарф", "шарф", ("RED", "GRAY", "BROWN")),
    Item("CLOTHING", "қолғап", "перчатки", ("BLACK", "BROWN")),
    Item("PETS", "мысық", "кошка", ("GRAY", "WHITE", "BLACK")),
    Item("PETS", "күшік", "щенок", ("BROWN", "WHITE", "YELLOW")),
    Item("ACCESSORIES", "рюкзак", "рюкзак", ("BLACK", "GRAY", "BLUE")),
    Item("ACCESSORIES", "әмиян", "кошелёк", ("BROWN", "BLACK", "RED")),
    Item("ACCESSORIES", "сағат", "часы", ("BLACK", "GRAY")),
    Item("ACCESSORIES", "көзілдірік", "очки", ("BLACK", "BROWN")),
    Item("OTHER", "қолшатыр", "зонт", ("BLACK", "YELLOW", "OTHER")),
    Item("OTHER", "велосипед", "велосипед", ("RED", "BLUE", "GREEN")),
    Item("OTHER", "кітап", "книга", ("OTHER", "BLUE")),
]

LOST_DETAILS = [
    "Соңғы рет {place} маңында көрдім. Тапсаңыз, жазыңыз! / Последний раз видел(а) у {place}.",
    "{place} жанында түсіріп алдым білем. Сыйақы беремін. / Скорее всего, обронил(а) у {place}.",
    "Сабақтан кейін жоғалды, {place} аумағында болдым. / Пропал(а) после пар у {place}.",
]
FOUND_DETAILS = [
    "{place} маңынан таптым. Иесіне қайтарамын. / Нашёл(ла) у {place}, верну владельцу.",
    "{place} жанында жатыр екен, өзімде сақтаулы. / Лежал(а) у {place}, храню у себя.",
    "{place} күзетшісіне тапсырдым, хабарласыңыз. / Передал(а) охране у {place}.",
]


def _today_kz() -> date:
    return (datetime.now(UTC) + KZ).date()


def _uuid(rng: random.Random) -> UUID:
    return UUID(int=rng.getrandbits(128), version=4)


def _title(kind: str, item: Item, color: str) -> str:
    kk_color, ru_color = COLOR_WORDS[color]
    if kind == "LOST":
        return f"{kk_color.capitalize()} {item.kk} жоғалды / Потеряно: {item.ru}"[:120]
    return f"{kk_color.capitalize()} {item.kk} табылды / Найдено: {item.ru}"[:120]


PHOTOS_DIR = Path(__file__).with_name("demo_photos")


def _demo_photo(item: Item, color: str) -> tuple[bytes, str]:
    """Stock photo of the item in this colour, re-encoded without metadata; else a drawing."""
    path = PHOTOS_DIR / f"{ITEMS.index(item):02d}_{color}.jpg"
    if not path.is_file():
        return _picture(item, color), "png"
    with Image.open(path) as image:
        buffer = io.BytesIO()
        image.convert("RGB").save(buffer, format="JPEG", quality=85)
    return buffer.getvalue(), "jpg"


def _picture(item: Item, color: str) -> bytes:
    """A flat drawing of the item category in its colour: clearly synthetic."""
    size = (640, 480)
    rgb = RGB[color]
    light = tuple(min(255, c + (255 - c) * 7 // 10) for c in rgb)
    if color == "WHITE":
        light = (205, 215, 225)
    image = Image.new("RGB", size, light)
    d = ImageDraw.Draw(image)
    outline = (30, 30, 30) if color in {"WHITE", "YELLOW"} else (255, 255, 255)
    c = item.category
    if c == "DOCUMENTS":
        d.rounded_rectangle((190, 110, 450, 370), 18, fill=rgb, outline=outline, width=6)
        for y in (170, 215, 260, 305):
            d.line((230, y, 410, y), fill=outline, width=8)
    elif c == "ELECTRONICS":
        d.rounded_rectangle((250, 70, 390, 410), 28, fill=rgb, outline=outline, width=6)
        d.rectangle((268, 105, 372, 350), fill=(210, 225, 240))
        d.ellipse((305, 365, 335, 395), outline=outline, width=5)
    elif c == "KEYS":
        d.ellipse((160, 160, 300, 300), outline=rgb, width=36)
        d.rectangle((290, 215, 500, 245), fill=rgb)
        d.rectangle((440, 245, 465, 290), fill=rgb)
        d.rectangle((475, 245, 500, 280), fill=rgb)
    elif c == "CLOTHING":
        d.polygon(
            [
                (220, 110),
                (280, 90),
                (360, 90),
                (420, 110),
                (500, 190),
                (450, 230),
                (420, 200),
                (420, 400),
                (220, 400),
                (220, 200),
                (190, 230),
                (140, 190),
            ],
            fill=rgb,
            outline=outline,
        )
    elif c == "PETS":
        d.ellipse((240, 220, 400, 380), fill=rgb)
        for box in (
            (200, 130, 260, 200),
            (270, 90, 330, 160),
            (340, 90, 400, 160),
            (410, 130, 470, 200),
        ):
            d.ellipse(box, fill=rgb)
    elif c == "ACCESSORIES":
        d.rounded_rectangle((200, 150, 440, 400), 30, fill=rgb, outline=outline, width=6)
        d.arc((250, 70, 390, 210), 180, 360, fill=rgb, width=22)
        d.rectangle((250, 260, 390, 330), outline=outline, width=6)
    else:
        d.ellipse((200, 120, 440, 360), fill=rgb, outline=outline, width=6)
        d.line((320, 360, 320, 430), fill=rgb, width=14)
    buffer = io.BytesIO()
    image.save(buffer, format="PNG", optimize=True)
    return buffer.getvalue()


def build(rng: random.Random, today: date, now: datetime) -> tuple[list[UserRecord], list[dict]]:
    """Users and listing specs (photo as (bytes, extension) or None). Reads only demo_photos/."""
    names = ["Айгерім", "Данияр", "Мәдина", "Ержан", "Аружан", "Нұрлан", "Дана", "Санжар"]
    password_hash = hash_password(DEMO_PASSWORD)
    users = [
        UserRecord(
            id=_uuid(rng),
            email=f"demo{i + 1}@example.com",
            password_hash=password_hash,
            display_name=f"{names[i]} (демо)",
            created_at=now - timedelta(days=DAYS_BACK + 5),
        )
        for i in range(USERS)
    ]

    specs: list[dict] = []

    def add(kind: str, item: Item, color: str, city: str, place: str, day: date, owner) -> None:
        details = rng.choice(LOST_DETAILS if kind == "LOST" else FOUND_DETAILS)
        description = (
            f"{details.format(place=place)} Түсі: {COLOR_WORDS[color][0]}. "
            "Синтетикалық демо-хабарландыру / синтетическое демо-объявление."
        )
        consent = rng.random() < 0.85
        method = rng.choice(["TELEGRAM", "PHONE"]) if consent else None
        number = len(specs) + 1
        value = None
        if method == "TELEGRAM":
            value = f"@demo_contact_{number:02d}"
        elif method == "PHONE":
            value = f"+7 700 000 00 {number:02d}"
        specs.append(
            dict(
                owner=owner,
                type=kind,
                item=item,
                color=color,
                city=city,
                place=place,
                event_date=day,
                title=_title(kind, item, color),
                description=description[:2000],
                contact_method=method,
                contact_value=value,
                contact_consent=consent,
                photo=rng.random() < 0.7,
            )
        )

    # 12 deliberate LOST/FOUND pairs: different authors, same item, colour and city,
    # dates 0-4 days apart. They show Smart Matching on the demo data.
    for _ in range(12):
        item = rng.choice(ITEMS)
        color = rng.choice(item.colors)
        city = rng.choice(list(CITIES))
        lost_owner, found_owner = rng.sample(users, 2)
        lost_day = today - timedelta(days=rng.randint(3, DAYS_BACK - 5))
        found_day = min(today, lost_day + timedelta(days=rng.randint(0, 4)))
        add("LOST", item, color, city, rng.choice(CITIES[city]), lost_day, lost_owner)
        add("FOUND", item, color, city, rng.choice(CITIES[city]), found_day, found_owner)

    # The rest: unrelated listings over all categories, cities and colours.
    for _ in range(46):
        item = rng.choice(ITEMS)
        color = rng.choice(item.colors)
        city = rng.choice(list(CITIES))
        day = today - timedelta(days=rng.randint(0, DAYS_BACK))
        add(
            rng.choice(["LOST", "FOUND"]),
            item,
            color,
            city,
            rng.choice(CITIES[city]),
            day,
            rng.choice(users),
        )

    rng.shuffle(specs)
    # About every seventh listing has already been returned to its owner.
    for spec in specs[::7]:
        spec["status"] = "RETURNED"
    for spec in specs:
        spec.setdefault("status", "ACTIVE")
        if spec["photo"]:
            spec["photo"] = _demo_photo(spec["item"], spec["color"])
        else:
            spec["photo"] = None
    return users, specs


def load_demo_data(database_url: str, media_dir: Path, *, if_empty: bool = False) -> int:
    """Insert the demo catalog. Returns the number of listings added (0 if skipped)."""
    engine = _create_sqlite_engine(database_url)
    database = engine.url.database
    if not database or not Path(database).is_file():
        raise ValueError("Select an existing SQLite file initialized with Alembic")
    with engine.connect() as connection:
        existing = connection.execute(select(func.count()).select_from(Listing)).scalar_one()
    if existing and if_empty:
        return 0

    rng = random.Random(SEED)
    today = _today_kz()
    now = datetime.now(UTC).replace(microsecond=0)
    users, specs = build(rng, today, now)

    store = SQLiteStore(engine)
    for user in users:
        if store.get_user_by_email(user.email) is None:
            store.add_user(user)
    media_dir.mkdir(parents=True, exist_ok=True)
    for spec in specs:
        photo_path = None
        if spec["photo"]:
            data, extension = spec["photo"]
            photo_path = f"{rng.getrandbits(128):032x}.{extension}"
            (media_dir / photo_path).write_bytes(data)
        # Published a few hours after the event, so "newest" and "event date" orders differ.
        event_time = datetime.combine(spec["event_date"], datetime.min.time(), UTC) - KZ
        created = min(now, event_time + timedelta(hours=rng.randint(8, 60)))
        store.add_listing(
            ListingRecord(
                id=_uuid(rng),
                owner_id=spec["owner"].id,
                type=spec["type"],
                status=spec["status"],
                title=spec["title"],
                description=spec["description"],
                category=spec["item"].category,
                city=spec["city"],
                approximate_location=spec["place"],
                event_date=spec["event_date"],
                contact_method=spec["contact_method"],
                contact_value=spec["contact_value"],
                contact_consent=spec["contact_consent"],
                photo_path=photo_path,
                created_at=created,
                updated_at=created,
                color=spec["color"],
            )
        )
    return len(specs)


def main() -> None:
    settings = get_settings()
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--database-url", default=settings.database_url)
    parser.add_argument("--media-dir", type=Path, default=settings.media_dir)
    parser.add_argument("--if-empty", action="store_true", help="skip if listings exist")
    args = parser.parse_args()
    try:
        added = load_demo_data(args.database_url, args.media_dir, if_empty=args.if_empty)
    except ValueError as error:
        parser.exit(1, f"{error}\n")
    if added:
        print(f"Tabyl demo data: {added} synthetic listings, {USERS} demo users ({DEMO_PASSWORD}).")
    else:
        print("Tabyl demo data: database already has listings, nothing added.")


if __name__ == "__main__":
    main()
