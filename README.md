## DOT APP Backend — Developer Guide

This is a FastAPI backend for processing work logs, audio transcription, summarization, and project/task management with optional database persistence. It provides pluggable AI providers (NVIDIA, Gemini, spaCy), CSV storage utilities, and MySQL-backed storage with JWT-based auth.

### Tech Stack
- **Framework**: FastAPI + Uvicorn 
- **DB**: MySQL (SQLAlchemy)
- **Auth**: OTP → JWT
- **AI Providers**: NVIDIA, Gemini, spaCy
- **Speech**: SpeechRecognition
- **Config**: Pydantic Settings (.env)

---

## Quickstart

### 1) Prerequisites
- Python 3.10+
- MySQL 8.x (or compatible) running and reachable

### 2) Clone and open backend directory
```bash
cd /Users/quriousclickmacmini2/DOT-APP/backend
```

### 3) Create venv and install dependencies
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
```

### 4) Configure environment (.env)
Create a file at `app/.env` or project root `.env` (both work; code points to `BASE_DIR/.env`).

```env
# Database
DB_HOST=127.0.0.1
DB_PORT=8889 
DB_NAME=dot_app
DB_USER=root
DB_PASSWORD=yourpassword

# Auth
JWT_SECRET=super-secret-long-random-string

# CORS (optional)
CORS_ORIGINS=["http://localhost:3000","http://127.0.0.1:3000","*"]

# AI Providers (optional but recommended)
GEMINI_API_KEY=your_gemini_api_key
NVIDIA_API_KEY=your_nvidia_api_key
```

The app builds `DATABASE_URL` dynamically as:
`mysql+pymysql://DB_USER:DB_PASSWORD@DB_HOST:DB_PORT/DB_NAME`

### 5) Initialize the database
```bash
python init_db.py
```
This creates tables defined in `app/schemas/database/user.py` via SQLAlchemy metadata.

### 6) Run the API
```bash
python run.py
```
Server runs at `http://127.0.0.1:8000` with auto-reload.

Health check: `GET /health`

Interactive docs: `http://127.0.0.1:8000/docs`

---

## Configuration Overview

- `app/config.py` defines `Settings` via Pydantic Settings. Key fields:
  - `DB_*`, `JWT_SECRET`, `CORS_ORIGINS`
  - `GEMINI_API_KEY`, `NVIDIA_API_KEY`, model names
  - `DATA_DIR` (default: `./data`), `MODEL_DIR` (default: `./models`)
- `.env` is read from project base (`backend/.env`). Directories are created if missing.
- Logs are written to `logs/app.log` and console.

---

## Architecture

- `app/main.py`: FastAPI app factory, CORS, health check, and router registration.
- `app/api/routes/`: HTTP endpoints
  - `ai.py`: Authenticated text analysis via `/{model}/analyze/text`
  - `audio.py`: File upload + STT + analysis via `/{model}/audio`
  - `summarize.py`: Meeting summarization `/{model}/text` and `/{model}/audio`
  - `auth.py`: OTP→JWT auth (`/v1/auth/register-otp`, `/v1/auth/verify-otp`)
  - `db_task.py`: DB-backed tasks (`/v1/tasks/...`) [JWT required]
  - `project_db.py`: DB-backed projects (`/v1/projects/...`) [JWT required]
  - `tasks.py`, `projects.py`: CSV-backed utilities
- `app/core/`: Services
  - `ai_service.py`: Model registry/dispatch to NVIDIA, Gemini, spaCy
  - `nvidia_service.py`, `gemini_service.py`, `spacy_service.py`: Provider adapters
  - `audio_processor.py`: Audio transcription using SpeechRecognition
  - `summarizer.py`: Pluggable summarizer registry (currently NVIDIA)
  - `database.py`: SQLAlchemy engine/session and `get_db`
  - `database_services/db_storage.py`: DB persistence helpers
  - `storage.py`: CSV-based storage utilities
  - `feedback_service.py`, `auth_service.py`: Feedback and auth flows
- `app/schemas/`: Pydantic schemas for API, DB models (`app/schemas/database/user.py`), and model I/O
- `app/utils/`: Helpers (JWT verify, responses, file ops)

---

## API Summary

Public:
- `GET /health` — service liveness
- `POST /{model}/audio` — upload mp3/wav/webm, transcribe, analyze with model
- `POST /{model}/text` — summarize conversation text

Auth (OTP → JWT):
- `POST /v1/auth/register-otp` — begin OTP flow with email
- `POST /v1/auth/verify-otp` — complete OTP, returns JWT

Protected (Authorization: Bearer <JWT>):
- `POST /{model}/analyze/text` — analyze raw text with model
- `POST /v1/tasks/add` — save a task (DB)
- `GET /v1/tasks` — list user tasks (DB)
- `GET /v1/projects` — list projects (DB)
- `GET /v1/projects/{project_id}` — project tasks, `?download_csv=true` returns CSV

CSV utilities (no auth):
- `POST /tasks/add` — append a task row to CSV
- `GET /projects` — list CSV projects
- `GET /projects/{name}/excerpt?limit=5` — first rows
- `GET /projects/{name}/download` — download CSV

Swagger/OpenAPI UI: `http://127.0.0.1:8000/docs`

---

## Auth and Security

1) Request OTP
```bash
curl -X POST http://127.0.0.1:8000/v1/auth/register-otp \
  -H 'Content-Type: application/json' \
  -d '{"email":"user@example.com"}'
```

2) Verify OTP
```bash
curl -X POST http://127.0.0.1:8000/v1/auth/verify-otp \
  -H 'Content-Type: application/json' \
  -d '{"user_id":"<from_step_1>","otp":"123456"}'
```

3) Call protected API
```bash
TOKEN=<jwt_from_verify>
curl -X POST http://127.0.0.1:8000/nvidia/analyze/text \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"text":"Yesterday I did ...","save_to_file":false}'
```

---

## Working with AI Providers

AI selection is route-parameterized: `/{model}/...` where model is one of:
- `nvidia`
- `gemini`
- `spacy`

`app/core/ai_service.py` maps model → service and calls `process_log_text(text, save_to_file)` on the provider.

### Add a new AI provider
1. Create `app/core/<your_model>_service.py` implementing:
   - `async def process_log_text(self, text: str, save_to_file: bool) -> dict`
2. Register it in `AIService.__init__`:
```python
self.model_services["your_model"] = YourModelService()
```
3. Call API as `POST /your_model/analyze/text` or `POST /your_model/audio` (audio uses the same model list for validation).

### Summarizers
- Meeting summarizers are pluggable via `app/core/summarizer.py` registry.
- To add a summarizer:
  1) Implement a class that extends `MeetingSummarizer` with `async summarize_text(self, text) -> str`.
  2) Register it: `summarizer_registry.register("your_model", YourSummarizer)`.
  3) Use at `POST /{your_model}/text` or `/audio`.

---

## Storage Options

### CSV storage
- `app/core/storage.py` writes tasks to `DATA_DIR` (default `./data`) grouped by project.
- Useful for quick prototyping and exporting.

### Database storage
- `app/core/database.py` configures SQLAlchemy engine/session
- Entities in `app/schemas/database/user.py`
- High-level operations in `app/core/database_services/db_storage.py`

Initialize DB once per environment:
```bash
python init_db.py
```

---

## Adding New Features

### Add a new route
1. Create a file in `app/api/routes/<feature>.py`.
2. Define an `APIRouter` and endpoints.
3. Include your router in `app/main.py` via `app.include_router(...)` with appropriate prefix and tags.

### Add a new Pydantic schema
1. Add to `app/schemas/<area>/...` or existing schema module.
2. Import where used in routes/services.

### Add DB models
1. Edit `app/schemas/database/user.py` to add SQLAlchemy models.
2. Run `python init_db.py` to apply metadata changes (or use migrations if you add Alembic later).

### Extend auth
- JWT validation is centralized in `app/utils/jwt_verification.py`.
- Wrap protected routes with `Security(security)` and call `verify_jwt_user(...)`.

---

## Local Testing Snippets

Analyze text (public NVIDIA summarizer route):
```bash
curl -X POST http://127.0.0.1:8000/nvidia/text \
  -H 'Content-Type: application/json' \
  -d '{"conversation":"Agenda: roadmap, blockers, next steps ..."}'
```

Upload audio for analysis:
```bash
curl -X POST 'http://127.0.0.1:8000/nvidia/audio' \
  -F 'file=@/path/to/meeting.wav' \
  -F 'save_to_file=false'
```

CSV add task:
```bash
curl -X POST http://127.0.0.1:8000/tasks/add \
  -H 'Content-Type: application/json' \
  -d '{"title":"Implement feature X","project":"My Project"}'
```

---

## Deployment Notes

- Bind to all interfaces if deploying behind a reverse proxy:
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 2
```
- Ensure environment variables are provided via `.env` or process manager (systemd, Docker, etc.).
- Persist `logs/` and `data/` directories as needed.

---

## start frontend 
- install dependencies

```bash
npm install
```
```bash
npm start 
```
```bash
npm run dev 
``` 

## how to restart web interface on server 

```bash 
npm run build
```
```bash 
pm2 list - (only to identify which service to restart)
```
```bash 
npm restart ailogs-frontend
```

## Troubleshooting

- "Model not found": Ensure the `{model}` path param is one of `nvidia|gemini|spacy` and registered in `AIService` or `summarizer_registry`.
- 401/403 on protected routes: Provide `Authorization: Bearer <JWT>` and verify `JWT_SECRET` matches the signing secret.
- DB connection errors: Verify `DB_HOST/PORT/NAME/USER/PASSWORD` and that MySQL is reachable; confirm the `pymysql` driver is installed (comes via SQLAlchemy extra).
- CORS issues: Update `CORS_ORIGINS` to include your frontend origin.
- Audio upload errors: Only `.mp3`, `.wav`, `.webm` accepted for `/analyze/{model}/audio`; ensure file exists and size limits are respected.

---


