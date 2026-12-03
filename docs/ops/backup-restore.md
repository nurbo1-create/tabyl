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

# 2. Қалпына келтіру: томдар бос болғанда (мысалы, down -v кейін)
docker compose up -d --build
docker compose cp ./backups/tabyl-<уақыт>.tar.gz backend:/app/data/restore.tar.gz
docker compose exec -T backend python - restore --archive /app/data/restore.tar.gz --db /app/data/tabyl.sqlite3 --media /app/media < scripts/backup_db.py
docker compose restart backend
```

`TABYL_DEMO_DATA=1` болса, бос базаға демо-деректер жүктеледі. Қалпына келтірілген база бос емес, сондықтан демо-деректер қайта жүктелмейді. Бірақ таза қалпына келтіру үшін 2-қадамда `TABYL_DEMO_DATA=0 docker compose up -d --build` қолданған дұрыс.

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

Шектеулер: Docker Compose нұсқасы осы ортада іске қосылмады (Docker daemon жоқ), оның уақыты өлшенбеген. Docker-те алғашқы тексеруді команда мүшесі өткізіп, нәтижесін осы кестеге қосуы керек. RPO: көшірме қолмен жасалады, автоматты кесте жоқ (MVP, деплой жоқ).
