# Резервтік көшірме және қалпына келтіру (НФТ-07, #42)

Tabyl деректері екі жерде: SQLite базасы (`tabyl.sqlite3`) және фото файлдары (`media/`). Docker Compose-та олар `backend_data` және `backend_media` томдарында. `docker compose down -v` екеуін де өшіреді, сондықтан көшірме томнан тыс, хостта сақталуы керек.

Скрипт: [`scripts/backup_db.py`](../../scripts/backup_db.py). Тек стандартты Python кітапханасы (3.12+). Бір `.tar.gz` архив жасайды: база, фото және `manifest.json` (пайдаланушы, хабарландыру және фото саны).

## Хостта (Docker-сіз)

```bash
python scripts/backup_db.py backup  --db backend/tabyl.sqlite3 --media backend/media --out backups
python scripts/backup_db.py verify  --archive backups/tabyl-<уақыт>.tar.gz
# backend тоқтатылған күйде:
python scripts/backup_db.py restore --archive backups/tabyl-<уақыт>.tar.gz --db backend/tabyl.sqlite3 --media backend/media
```

## Docker Compose-та

```bash
# 1. Көшірме контейнер ішінде жасалады, сосын хостқа шығарылады
docker compose exec -T backend python - backup --db /app/data/tabyl.sqlite3 --media /app/media --out /app/data/backups < scripts/backup_db.py
docker compose cp backend:/app/data/backups ./backups

# 2. Таза қалпына келтіру (down -v кейін)
docker compose run --rm --no-deps -T -v "${PWD}/backups:/backups:ro" backend \
  python - restore --archive /backups/tabyl-<уақыт>.tar.gz \
  --db /app/data/tabyl.sqlite3 --media /app/media < scripts/backup_db.py
docker compose up -d
```

`docker compose run` қалпына келтіруді жеке контейнерде орындайды. Backend қалпына келтіру аяқталған соң іске қосылады. Қалпына келтірілген база бос болмаса, демо-деректер қайта жүктелмейді.

## Тексеру: нақты прогон

| | |
|---|---|
| Күні | 2026-12-03, 18:27 (UTC+05:00) |
| Кім | **Claude (AI көмекші)**, Нурболдың тапсырмасы бойынша |
| Орта | Docker-сіз жергілікті орта: Python 3.13, демо-каталогпен жаңа база (`alembic upgrade head` + `python -m app.db.demo_data`) |

1. `backup`: архив 43 236 байт, manifest: 8 пайдаланушы, 70 хабарландыру, 52 фото.
2. Апатты имитациялау: база файлы мен `media/` бумасы толық өшірілді (`down -v` баламасы).
3. `restore`: «Қалпына келтірілді: users 8, listings 70, фото 52». Скрипт ішіндегі өлшем 0,01 с, командаға толық уақыт (`time`) 0,045 с. Бумада 52 фото.
4. Backend қалпына келтірілген базамен іске қосылды, [UAT-01…08](../qa/uat-protocol.md) сол базада өтті: кіру, каталог, фото, Smart Matching жұмыс істеді.

Бұл прогон Docker-сіз орындалды. Кейінгі Compose прогоны төменде берілген. RPO: көшірме қолмен жасалады, автоматты кесте жоқ (MVP, деплой жоқ).

### Windows жүйесіндегі қайта тексеру

2026-12-03 күні Codex Windows жүйесінде Python 3.13.17 және синтетикалық демо-деректермен тексерді. Бастапқы нұсқа уақытша SQLite файлын өшіру кезінде `WinError 32` қатесімен тоқтады. SQLite қосылымдары жабылғаннан кейін архив сәтті жасалды және жаңа бос бумаға қалпына келтірілді.

- Қалпына келтіру командасы PowerShell `Measure-Command` бойынша 0,221 с орындалды. Скрипт ішіндегі өлшем 0,13 с.
- Базада 70 хабарландыру бар. Барлық 52 фотоның SHA-256 бақылау қосындысы бастапқы файлдармен сәйкес келді. SQLite `PRAGMA integrity_check` нәтижесі — `ok`.
- Жоқ архивті көрсету «Архив табылмады» хабарын және 1 шығу кодын берді. Жаңа база жасалмады.

### Docker Compose жүйесіндегі қайта тексеру

2026-12-03, 21:26 (UTC+06:00). Codex Нұрбектің тапсырмасы бойынша Windows 10, Docker Desktop 4.101.0 және Compose v5.8.1 ортасында жеке `tabyl-nurbek-qa-4244` жобасында тексерді.

1. Синтетикалық базаның архиві хостқа көшіріліп, тексерілді. Архивте 8 пайдаланушы, 70 хабарландыру және 52 фото бар.
2. `docker compose down -v` орындалды. Жобаның екі деректер томы да жойылғаны тексерілді.
3. Архив жаңа томдарға жеке Compose контейнерімен қалпына келтірілді. Скрипт ішіндегі өлшем 0,04 с, контейнерді іске қосумен бірге қалпына келтіру командасы 1,23 с, ал қалпына келтіруді бастаудан backend `healthy` күйіне дейін 7,45 с өтті.
4. Backend `TABYL_DEMO_DATA=0` параметрімен іске қосылды. Базада 70 хабарландыру қалпына келді, 52 фотоның SHA-256 қосындысы архивпен сәйкес келді, SQLite `PRAGMA integrity_check` нәтижесі — `ok`.
