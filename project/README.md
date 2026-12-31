# LifeOS — AI-Powered Personal Life Management Assistant

A modern, minimalist, installable PWA for organizing daily life: tasks, calendar,
habits, workouts, study planning, and more — built progressively, phase by phase.

**Current status: Phase 1 complete** (project foundation, frontend shell, auth UI,
onboarding with notification tone selection, FastAPI backend skeleton).

---

## Tech Stack

| Layer     | Technology |
|-----------|------------|
| Frontend  | Vue 3, Vite, TypeScript-ready structure, Vue Router, Pinia, Axios, Tailwind CSS, vite-plugin-pwa |
| Backend   | Python, FastAPI, SQLAlchemy 2.0, Pydantic v2, Alembic |
| Database  | MariaDB |
| PWA       | Service worker (Workbox), offline app shell, installable on Windows/Android |

## Project Structure

```
├── index.html                  # Frontend entry
├── src/                        # Vue 3 frontend
│   ├── components/             # Reusable UI components
│   ├── constants/              # Static data (notification tones, etc.)
│   ├── layouts/                # App shell (sidebar, mobile drawer)
│   ├── router/                 # Route definitions + guards
│   ├── services/               # API client, notification delivery abstraction
│   ├── stores/                 # Pinia stores
│   ├── types/                  # Shared TypeScript types
│   ├── utils/                  # Small helpers
│   └── views/                  # Pages (auth, onboarding, dashboard, settings)
├── backend/                    # Python FastAPI backend (separate folder)
│   ├── app/
│   │   ├── api/                # HTTP layer (routes, dependencies)
│   │   ├── core/               # Config, security, database session
│   │   ├── db/                 # Base classes, model registry
│   │   ├── models/             # SQLAlchemy ORM models
│   │   ├── schemas/            # Pydantic validation schemas
│   │   └── main.py             # App entry point
│   ├── alembic/                # Database migrations
│   ├── tests/                  # Pytest suite
│   └── requirements.txt
└── public/                     # PWA manifest, icons
```

## Getting Started (Local Development)

### Prerequisites

- Node.js 18+
- Python 3.11+
- MariaDB 10.6+ running locally (or a reachable server)

### 1. Frontend

```bash
npm install
npm run dev          # Dev server at http://localhost:5173
npm run build        # Type-check + production build (PWA assets generated)
```

The frontend expects the backend at `/api/v1`. By default it calls
`(VITE_API_BASE_URL || '/api/v1')`. For local development either:

- run the backend on port 8000 and add a proxy, or
- create a `.env` file in the project root: `VITE_API_BASE_URL=http://localhost:8000/api/v1`

### 2. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # Then edit values (see below)
```

Edit `backend/.env`:

- `SECRET_KEY` — generate with `openssl rand -hex 32`
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` — your MariaDB instance

Create the database and run migrations:

```sql
CREATE DATABASE lifeos CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'lifeos'@'localhost' IDENTIFIED BY 'your-password';
GRANT ALL PRIVILEGES ON lifeos.* TO 'lifeos'@'localhost';
```

```bash
alembic upgrade head      # Apply migrations
uvicorn app.main:app --reload --port 8000
```

API docs are then available at http://localhost:8000/docs

### 3. Tests

```bash
cd backend
python -m pytest tests/ -q
```

Tests run against an in-memory SQLite database — no MariaDB needed for the test suite.

---

## What Works Now (Phase 1)

**Frontend**

- Landing page, registration, login, and forgot-password interfaces
- Four-step guided onboarding: display name → timezone & schedule preference →
  notification tone selection → browser notification permission
- Notification tone picker with 5 original tones, per-tone preview, selection state
- Settings → Notifications: change tone, toggle sounds, permission status,
  test notification, default reminder preference
- Settings → Profile: display name and timezone
- Responsive app shell: collapsible desktop sidebar, mobile drawer
- PWA: installable, offline app shell via service worker
- Notification delivery abstraction: in-app sound playback (Web Audio,
  locally synthesized — no external services), browser notifications with honest
  platform behavior, graceful fallbacks

**Backend**

- Layered FastAPI structure (routes / schemas / models / core)
- Registration, login, JWT-based auth, `/auth/me`, forgot-password interface
- Onboarding completion endpoint; validates tone IDs server-side
- Notification preferences GET/PUT; profile update endpoint
- Pydantic validation, bcrypt password hashing, generic error responses
- CORS configuration, environment-based settings
- Alembic migration scaffolding
- 11 passing tests covering auth and preference flows

## Planned (Not Yet Implemented)

Honest status — these are scaffolded, not functional:

- Tasks, calendar/events, reminders (Phase 2–3)
- Backend-driven reminder scheduling and Web Push (Phase 3)
- Workouts, study planner, habits (Phase 4)
- Food journal, wardrobe, personal development (Phase 5)
- AI assistant with validated function-calling (Phase 6)
- Offline sync engine with conflict resolution (Phase 6)
- Real password-reset email delivery (Phase 2)

## Important Platform Notes

- **Notification sounds:** browsers cannot force a custom sound on native OS
  notifications — Windows and Android control those sounds at the system level.
  LifeOS plays your chosen tone for **in-app** notifications; native/browser
  notifications use the OS default sound. The UI states this honestly.
- **Notification permission** is requested during onboarding (user gesture),
  never on first page load.
- **Delivery guarantees:** no system can guarantee notification delivery when a
  browser is closed or an OS restricts background activity. Reminder status
  tracking and missed-reminder surfacing are planned for Phase 3.

## Security

- Passwords hashed with bcrypt
- JWT bearer tokens; `Authorization` header only, no secrets in frontend code
- Backend validates every payload with Pydantic; unknown tone IDs rejected
- Login and forgot-password endpoints return identical responses regardless of
  whether an account exists (no user enumeration)
- CORS restricted to configured origins
- All secrets via environment variables (`.env` is gitignored)
