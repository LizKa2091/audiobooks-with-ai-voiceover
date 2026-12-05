# Аудиокниги с ИИ-озвучкой

Веб-платформа и (в перспективе) мобильное приложение, которые превращают **PDF-книги** в **аудиокниги** с **синхронизацией текста и звука**. Пользователь загружает PDF, система извлекает и очищает текст, синтезирует речь и отдаёт книгу в личную библиотеку. При прослушивании подсвечивается текущее слово; можно перейти к любому месту тапом по тексту или по шкале плеера.

Репозиторий — **монорепозиторий** для команды из трёх направлений: фронтенд, бэкенд, мобилка.

| Пакет | Статус | Описание |
|-------|--------|----------|
| [`client/`](client/) | MVP | React + Vite, веб-интерфейс |
| [`server/`](server/) | MVP | FastAPI, обработка PDF, TTS, API |
| [`mobile/`](mobile/) | Заготовка | Flutter (планируется) |

---

## Содержание

- [Возможности](#возможности)
- [Архитектура](#архитектура)
- [Структура репозитория](#структура-репозитория)
- [Технологии](#технологии)
- [Быстрый старт (Docker)](#быстрый-старт-docker)
- [Локальная разработка](#локальная-разработка)
- [Юнит-тесты](#юнит-тесты)
- [Переменные окружения](#переменные-окружения)
- [API](#api)
- [Фронтенд и режим демо-данных](#фронтенд-и-режим-демо-данных)
- [Деплой](#деплой)
- [Git и ветки](#git-и-ветки)
- [Дополнительная документация](#дополнительная-документация)

---

## Возможности

### Реализовано в MVP

- **Загрузка PDF** — выбор файла, отображение шагов обработки (приём → OCR → структура → очистка → озвучка).
- **Библиотека** — список книг, прогресс прослушивания, сортировка (дата / название / жанр).
- **Читалка** — аудиоплеер, подсветка слова по таймкоду, перемотка по слову и по шкале.
- **Бэкенд** — асинхронный пайплайн (Celery), хранение в PostgreSQL и S3-совместимом хранилище, REST API в camelCase под фронт.
- **Офлайн-демо на фронте** — если API недоступен, показываются моковые данные и информационный баннер (без «красных» ошибок).

### Планируется (вне текущего MVP)

Аккаунты и синхронизация между устройствами, выбор голоса и эмоций, таймер сна, экспорт MP3, офлайн-режим, заметки и выделения, мобильное приложение (Flutter).

---

## Архитектура

```text
┌─────────────┐     HTTPS      ┌──────────────┐
│   client    │ ──────────────►│     api      │
│  (React)    │   /api/*       │  (FastAPI)   │
└─────────────┘                └──────┬───────┘
                                      │
                    ┌─────────────────┼─────────────────┐
                    ▼                 ▼                 ▼
              ┌──────────┐      ┌──────────┐      ┌──────────┐
              │ Postgres │      │  Redis   │      │  MinIO   │
              │  (книги) │      │ (очередь)│      │ PDF/MP3  │
              └──────────┘      └────┬─────┘      └──────────┘
                                     │
                                     ▼
                              ┌──────────────┐
                              │   worker     │
                              │   (Celery)   │
                              │ OCR · NLP ·  │
                              │     TTS      │
                              └──────────────┘
```

**Пайплайн обработки книги** (воркер):

```text
ingest → ocr → cleanup → structure → tts → bundle → ready
```

1. **ingest** — PDF во временное хранилище и в S3.  
2. **ocr** — извлечение текста (pypdf) или OCR сканов (Tesseract).  
3. **cleanup** — очистка артефактов.  
4. **structure** — разбиение на предложения и слова (spaCy).  
5. **tts** — синтез речи (Yandex SpeechKit или `mock` без ключей).  
6. **bundle** — сборка `ReaderBundle` (аудио URL + таймкоды слов).

---

## Структура репозитория

```text
audiobooks-with-ai-voiceover/
├── client/                 # Веб-клиент (React + TypeScript + Vite)
│   ├── src/
│   │   ├── api/            # Запросы к бэкенду + fallback на стабы
│   │   ├── pages/          # Главная, библиотека, загрузка, читалка
│   │   └── features/       # reader, upload
│   ├── Dockerfile          # Сборка + nginx
│   └── .env.example
├── server/                 # Бэкенд (FastAPI)
│   ├── app/
│   │   ├── api/            # REST-роуты
│   │   ├── models/         # SQLAlchemy
│   │   ├── schemas/        # Pydantic (camelCase для фронта)
│   │   ├── services/       # OCR, TTS, S3, NLP
│   │   └── tasks/          # Celery
│   ├── alembic/            # Миграции БД
│   ├── Dockerfile          # API
│   ├── Dockerfile.worker   # Celery worker
│   └── .env.example
├── mobile/                 # Заготовка под Flutter
├── docker-compose.yml      # Postgres, Redis, MinIO, api, worker, client
└── README.md               # Этот файл
```

---

## Технологии

| Слой | Стек |
|------|------|
| **Фронтенд** | React 19, TypeScript, Vite, React Router |
| **Бэкенд** | Python 3.12, FastAPI, SQLAlchemy, Alembic, Celery |
| **БД** | PostgreSQL 16 |
| **Очередь** | Redis 7 |
| **Файлы** | MinIO (S3 API) — PDF и MP3 |
| **OCR** | pypdf, Tesseract, pdf2image |
| **NLP** | spaCy (`ru_core_news_sm`) |
| **TTS** | Yandex SpeechKit (или `mock` для разработки) |
| **Инфра** | Docker Compose |

---

## Быстрый старт (Docker)

Если команда уже развернула клиент и сервер и включила SpeechKit, откройте выданную ссылку и загрузите PDF. Docker и ключ Yandex Cloud нужны только тому, кто разворачивает приложение.

### 1. Установите Docker и скачайте проект

- **Windows и macOS:** установите [Docker Desktop](https://www.docker.com/products/docker-desktop/), запустите его и дождитесь запуска Docker Engine. На Windows используйте Linux-контейнеры через WSL 2. Если Docker Desktop не запускается, сверьте версию Windows и настройки виртуализации с [инструкцией по установке для Windows](https://docs.docker.com/desktop/setup/install/windows-install/).
- **Linux:** установите [Docker Engine](https://docs.docker.com/engine/install/) и [плагин Docker Compose](https://docs.docker.com/compose/install/linux/), либо Docker Desktop.
- На странице проекта в GitHub нажмите **Code → Download ZIP** и распакуйте архив. Откройте PowerShell или терминал в распакованной папке, где лежит `docker-compose.yml`. Git, Python и Node.js отдельно устанавливать не требуется.

Проверьте, что Docker запущен и видит Compose v2. Для этой конфигурации нужен Compose 2.24 или новее.

```text
docker info
docker compose version
```

### 2. Выберите режим озвучки

**Быстрая проверка без ключа.** Пропустите этот шаг. В режиме `mock` PDF обрабатывается, а плеер и подсветка работают с беззвучной дорожкой.

**Настоящая озвучка.** Понадобятся интернет и настройки Yandex SpeechKit:

1. В [консоли Yandex Cloud](https://console.yandex.cloud/) выберите каталог с активным биллингом и скопируйте его ID.
2. Создайте сервисный аккаунт. Выдайте ему на каталог роль `ai.speechkit-tts.user` и выпустите API-ключ с областью действия `yc.ai.speechKitTts.execute`. Сохраните секретное значение ключа. [Аутентификация в SpeechKit](https://yandex.cloud/ru/docs/speechkit/concepts/auth).
3. Скопируйте `.env.example` в `.env` **в той же папке, где лежит `docker-compose.yml`**. В PowerShell используйте `Copy-Item .env.example .env`, в macOS или Linux — `cp .env.example .env`. Откройте `.env` в текстовом редакторе. На Windows проверьте, что имя файла не стало `.env.txt`.
4. Укажите данные каталога и ключ. Файл `.env` хранится на компьютере, где работает сервер, и исключён из Git. SpeechKit получает извлечённый текст PDF для синтеза речи.

```dotenv
TTS_PROVIDER=yandex
YANDEX_API_KEY=значение_вашего_API_ключа
YANDEX_FOLDER_ID=ID_вашего_каталога
YANDEX_VOICE=filipp
```

### 3. Запустите приложение и проверьте звук

Выполните команду в папке проекта. При первом запуске Docker скачивает образы и модель обработки текста, поэтому сборка может занять несколько минут.

```text
docker compose up -d --build --wait --wait-timeout 180
```

1. Откройте [приложение](http://localhost:5173). Компоненты запускаются вместе, включая API, воркер и хранилище.
2. Нажмите **Загрузить PDF**. Для первой проверки выберите короткий PDF с выделяемым русским текстом.
3. Дождитесь окончания обработки, откройте книгу из библиотеки и нажмите **Воспроизвести**. В режиме `yandex` должны быть слышны слова. Режим `mock` позволяет проверить плеер и подсветку.

Если вы включили SpeechKit после первого запуска, выполните `docker compose up -d`, чтобы Compose применил настройки, затем загрузите PDF заново. MP3, созданный в режиме `mock`, останется беззвучным.

### Если что-то пошло не так

| Что видно | Что проверить |
|---|---|
| Docker сообщает, что не может подключиться | Запустите Docker Desktop или Docker Engine и повторите `docker info`. |
| Docker сообщает, что порт уже занят | Закройте свою копию приложения или другую программу, занявшую указанный порт, и повторите запуск. |
| Страница показывает демо-данные | Откройте [проверку API](http://localhost:8000/health). Ожидаемый ответ — `{"status":"ok"}`. Проверьте `docker compose ps -a` и `docker compose logs --tail=100 api worker client`. Завершение `minio-init` с кодом 0 ожидаемо. |
| Подсветка идёт, а звука нет | Проверьте `TTS_PROVIDER` в корневом `.env`, обновите контейнеры через `docker compose up -d` и загрузите новый PDF. |
| Обработка завершилась ошибкой SpeechKit | Проверьте ID каталога, область действия ключа и роль сервисного аккаунта. Серверу требуется HTTPS-доступ к `tts.api.cloud.yandex.net`. Для диагностики используйте `docker compose logs --tail=100 worker`. |

Документация API доступна по адресу [localhost:8000/docs](http://localhost:8000/docs). Остановка приложения с сохранением библиотеки: `docker compose down`. Для повторного запуска: `docker compose up -d`.

---

## Локальная разработка

Вариант для разработки с горячей перезагрузкой. Для инфраструктуры по-прежнему нужен Docker.

### 1. Инфраструктура (Docker)

```bash
docker compose up -d postgres redis minio minio-init
```

### 2. Бэкенд

Подробности — в [`server/README.md`](server/README.md).

```bash
cd server
python -m venv .venv

# Windows
.venv\Scripts\activate
# macOS / Linux
# source .venv/bin/activate

pip install -r requirements.txt
python -m spacy download ru_core_news_sm
cp .env.example .env

alembic upgrade head
```

**Терминал 1 — API:**

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

**Терминал 2 — Celery worker:**

```bash
celery -A app.tasks.celery_app worker --loglevel=info
```

На Windows для OCR могут понадобиться отдельно: [Tesseract](https://github.com/tesseract-ocr/tesseract), [Poppler](https://github.com/oschwartz10612/poppler-windows/releases), **ffmpeg** (для конвертации аудио в mock-режиме).

### 3. Фронтенд

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

Откройте http://localhost:5173 (порт Vite по умолчанию).

Сборка и линт:

```bash
npm run build
npm run lint
```

---

## Юнит-тесты

Запускайте команды клиента и сервера из соответствующих папок. Для этих тестов не нужны Docker, база данных, Redis, модель spaCy или ключ SpeechKit.

**Клиент (Node.js 22 начиная с 22.12 или Node.js 24):**

```bash
cd client
npm ci
npm test
```

**Сервер (Python 3.12):**

```bash
cd server
python -m venv .venv
# macOS / Linux
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m unittest discover -s tests -v
```

В PowerShell после создания окружения запустите:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

На клиенте проверяются сортировка библиотеки, подсветка по таймкодам и обработка загрузки PDF. На сервере — извлечение и очистка текста, построение таймкодов и взаимодействие со SpeechKit. Внешние вызовы в юнит-тестах заменены заглушками.

### Результаты контрольного запуска

**Клиент — 18 тестов успешно.**

![Вывод Vitest: 18 тестов прошли](docs/test-results/client-unit-tests.png)

**Сервер — 13 тестов успешно.**

![Вывод unittest: Ran 13 tests, OK](docs/test-results/server-unit-tests.png)

---

## Переменные окружения

### Клиент (`client/.env`)

| Переменная | Описание |
|------------|----------|
| `VITE_API_BASE_URL` | URL бэкенда без завершающего `/`. Пустое значение в `.env.example` подставляет `http://localhost:8000`. В Docker-сборке клиента задаётся `http://localhost:8000`, чтобы браузер на хосте ходил на проброшенный порт API. |

### Сервер (`server/.env`)

Полный список — в [`server/.env.example`](server/.env.example). Основное:

| Переменная | Описание |
|------------|----------|
| `DATABASE_URL` | PostgreSQL |
| `CELERY_BROKER_URL` / `CELERY_RESULT_BACKEND` | Redis |
| `S3_*` | MinIO / AWS S3 |
| `CORS_ORIGINS` | Origins фронта (через запятую) |
| `TTS_PROVIDER` | `yandex` или `mock` |
| `YANDEX_API_KEY`, `YANDEX_FOLDER_ID`, `YANDEX_VOICE` | Yandex SpeechKit |
| `DEMO_USER_ID` | UUID демо-пользователя (MVP без авторизации) |

При запуске через Docker Compose задавайте режим озвучки в корневом `.env` (шаблон [`.env.example`](.env.example)). Внутри сети Compose серверы доступны по именам `postgres`, `redis`, `minio`.

---

## API

Базовый префикс: **`/api`**. Схемы ответов — **camelCase** (совместимость с TypeScript-клиентом).

| Метод | Путь | Описание |
|-------|------|----------|
| `GET` | `/health` | Проверка живости API |
| `GET` | `/api/books` | Список книг |
| `POST` | `/api/books/upload` | Загрузка PDF → `202`, старт пайплайна |
| `GET` | `/api/books/{id}/status` | Статус обработки (шаг, процент) |
| `GET` | `/api/jobs/{id}` | Статус задачи Celery |
| `GET` | `/api/books/{id}/reader` | Контент читалки (`ReaderBundle`) или `202` / `404` |
| `PATCH` | `/api/books/{id}/progress` | Сохранение прогресса (`progressPercent` / `progressSec`) |

Интерактивная документация: **http://localhost:8000/docs**

---

## Фронтенд и режим демо-данных

Клиент при старте проверяет **`GET /health`**. Если API недоступен или запросы падают:

- данные берутся из **локальных стабов** (и `localStorage` для книг, загруженных в демо-режиме);
- показывается **жёлтый баннер**: сервер не запущен, используются демо-данные;
- **нет** навязчивых ошибок в интерфейсе.

Если API отвечает — баннер скрыт, используются реальные эндпоинты (`/api/books`, upload, reader).

Маршруты приложения:

| Путь | Страница |
|------|----------|
| `/` | Главная |
| `/library` | Библиотека |
| `/upload` | Загрузка PDF |
| `/reader/:bookId` | Читалка |

---

## Деплой

### Веб-клиент (Vercel и аналоги)

Деплоятся **только статика** из `client/`:

- **Root Directory:** `client`
- **Build:** `npm run build`
- **Output:** `dist`
- **Environment:** `VITE_API_BASE_URL=https://ваш-api.example.com`

Для прямого открытия маршрутов React Router настройте в Vercel переписывание маршрутов на `index.html`. Для загрузки PDF и озвучки нужны доступные из браузера HTTPS-адреса API и аудиофайлов. Сам ключ SpeechKit хранится на стороне воркера.

### Бэкенд

FastAPI + Celery + PostgreSQL + Redis + S3 **не рассчитаны на serverless-хостинг вроде Vercel**. Нужен отдельный хост:

- Railway, Render, Fly.io, VPS, Kubernetes и т.п.
- Отдельные процессы: **API**, **Celery worker**, managed **Postgres** / **Redis**, **S3** или MinIO.

В `CORS_ORIGINS` на сервере укажите URL фронта (например `https://your-app.vercel.app`).

### Docker на сервере

На VPS можно использовать тот же `docker compose up -d --build`, предварительно задав продакшен-переменные и домены (reverse proxy: nginx / Caddy с TLS).

---

## Git и ветки

| Ветка | Назначение |
|-------|------------|
| **`main`** | Релизы, готовый MVP. Прямые коммиты не делаем. |
| **`dev`** | Основная разработка. Сюда идут Merge Request'ы. |

Формат веток:

```text
feat/<направление>/<краткое-имя>
fix/<направление>/<краткое-имя>
```

Направления: `client`, `server`, `mobile`.

Примеры:

- `feat/client/reader-audio-sync`
- `feat/server/mvp-backend`
- `fix/client/api-mock-fallback`

Коммиты — осмысленные, на английском; в MR — описание «зачем», не только «что».

---

## Дополнительная документация

- [server/README.md](server/README.md) — API, пайплайн, переменные бэкенда  
- [client/.env.example](client/.env.example) — настройка фронта  
- [server/.env.example](server/.env.example) — настройка бэкенда  

---

## Команда и контакты

Проект ведётся командой из трёх направлений: **фронтенд** (`client`), **бэкенд** (`server`), **мобилка** (`mobile`). Вопросы по своему слою — в соответствующих MR и чатах; общие решения по API и контрактам данных — согласовывать до merge в `dev`.

