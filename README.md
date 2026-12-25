# Gatherly — Event Management Portal

Gatherly is a full-stack event management portal for discovering events, managing registrations, and running organizer and platform administration workflows. It is built as a monorepo with a React/Vite frontend and a FastAPI/PostgreSQL backend.

The project has completed Stages 1–14, including production readiness, security hardening, deployment preparation, final validation, and submission documentation. It has not been deployed.

## Project overview

Gatherly supports three account roles with server-side authorization:

- Attendees discover published events, book seats, cancel registrations, and track their registrations.
- Organizers create and manage their own events across the full lifecycle, view attendee rosters, and use scoped analytics.
- Administrators manage platform users, categories, events, registrations, and platform-wide metrics.

The backend owns all business rules, including capacity limits, registration deadlines, event ownership, account state, and role checks. The frontend shows clear loading, empty, error, and success states for API operations.

## Key features

- Public landing page and published-event discovery with search, category, location, date, availability filters, sorting, and pagination.
- Event details with image gallery, registration deadline, live seat availability, and attendee actions.
- Attendee registration and cancellation with confirmation dialogs and duplicate/overbooking protection.
- Attendee "My Registrations" page with status filters.
- Organizer dashboard with eight scoped aggregate metrics and four accessible charts.
- Organizer event management across DRAFT, PUBLISHED, CANCELLED, and COMPLETED events, with filtering, search, sorting, pagination, and lifecycle actions.
- Event create/edit forms, event image URL management, and attendee roster views.
- Admin dashboard with ten platform-wide metrics.
- Admin user management with activation, deactivation, role changes, and self/last-admin safeguards.
- Admin category, event, and registration management.
- Scoped organizer/admin analytics endpoint using constant-count aggregate queries.
- Environment-driven CORS, trusted hosts, production configuration validation, and per-process rate limiting.
- Accessible dialogs with focus trapping, Escape close, and focus restoration.
- Reduced-motion support and an application error boundary.

## User roles and permissions

| Capability | ATTENDEE | ORGANIZER | ADMIN |
| --- | --- | --- | --- |
| Browse published events and availability | Yes | Yes | Yes |
| Register for an event | Yes | No | No |
| View/cancel own registration | Yes | No | No |
| Create events | No | Yes, owned | Yes, platform-wide |
| Edit, publish, cancel, delete own events | No | Own only | Any event |
| View event attendee roster | No | Owning events only | Any event |
| View organizer dashboard analytics | No | Own scope | Platform scope |
| Manage categories | No | No | Yes |
| Manage users, roles, and account state | No | No | Yes |
| View platform admin dashboard and registrations | No | No | Yes |

Public registration always creates an ATTENDEE account. Extra fields such as `role` are rejected by the request schema.

## Technology stack

**Frontend:** React 19, Vite 6, JavaScript, Tailwind CSS v4, React Router v7, Framer Motion, Lucide React, Vitest, React Testing Library, ESLint.

**Backend:** FastAPI, Uvicorn, SQLAlchemy 2.x, PostgreSQL with psycopg 3, Alembic, Pydantic v2, pydantic-settings, PyJWT, Argon2id via argon2-cffi, pytest, HTTPX, Ruff.

Charts are custom accessible SVG/CSS components. Recharts is not installed in this project.

## System architecture

```text
Browser
  │
  ├── React 19 SPA (Vite build, React Router, AuthContext, API client)
  │        │ HTTPS JSON + Bearer JWT
  │        ▼
  └── FastAPI API (/api/v1)
           ├── Routing and Pydantic request/response schemas
           ├── Auth dependencies: JWT validation, active-user check, RBAC
           ├── Rate-limit dependencies (per-process, per-client)
           ├── Service layer: auth, events, registrations, admin, categories, images
           └── SQLAlchemy 2.x ORM
                    │
                    ▼
              PostgreSQL (Alembic-managed schema)
```

Production topology prepared by this repository: Vercel hosts the Vite frontend, Render hosts the FastAPI service, and Render PostgreSQL hosts the database. No live deployment has been created.

## Project structure

```text
gatherly-event-management-portal/
├── .env.example                     # Root development environment template
├── .gitignore
├── README.md
├── DEPLOYMENT_CHECKLIST.md          # Render + Vercel production checklist
├── SUBMISSION_CHECKLIST.md          # Final validation and internship submission status
├── docs/
│   └── screenshots/                 # Application screenshots for README and submission
├── backend/
│   ├── .env.example                 # Development backend template
│   ├── .env.production.example      # Production backend template (Render)
│   ├── alembic.ini
│   ├── pyproject.toml
│   ├── requirements.txt
│   ├── requirements-dev.txt
│   ├── app/
│   │   ├── api/
│   │   │   ├── dependencies/auth.py
│   │   │   ├── routes/              # auth, events, registrations, admin, categories, health
│   │   │   └── router.py
│   │   ├── core/                    # config, security, rate_limit
│   │   ├── db/                      # declarative base, lazy engine/session, safety guards
│   │   ├── models/                  # User, Event, EventRegistration, categories, images
│   │   ├── schemas/                 # Pydantic schemas
│   │   ├── services/                # business logic and domain exceptions
│   │   └── main.py
│   ├── migrations/
│   │   ├── env.py
│   │   └── versions/
│   └── tests/
└── frontend/
    ├── .env.example
    ├── .env.production.example
    ├── vercel.json                  # SPA fallback rewrite
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── components/              # shared UI, charts, layouts, dialogs, ErrorBoundary
        ├── context/AuthContext.jsx
        ├── data/sampleEvents.js
        ├── lib/                     # apiClient, useDialogFocus
        ├── pages/                   # public, attendee, organizer, admin pages
        ├── __tests__/
        └── main.jsx
```

## Screenshots

All screenshots below were captured from the running Gatherly application during local validation. The backend used a temporary isolated in-memory SQLite database with seeded verification data, not a project database, and the frontend used the real Vite application. No screenshot is a mockup or generated illustration.

### Desktop

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/landing-desktop.png" alt="Gatherly landing page" width="100%" />
      <br /><sub><strong>Landing page</strong> — product overview and live upcoming events.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/events-desktop.png" alt="Event discovery page" width="100%" />
      <br /><sub><strong>Public event discovery</strong> — search, filters, sorting, and availability.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/event-detail-desktop.png" alt="Event details page" width="100%" />
      <br /><sub><strong>Event details</strong> — schedule, venue, capacity, and registration action.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/my-registrations-desktop.png" alt="Attendee My Registrations page" width="100%" />
      <br /><sub><strong>My Registrations</strong> — attendee confirmed and cancelled registration states.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/login-desktop.png" alt="Login page" width="100%" />
      <br /><sub><strong>Login</strong> — JWT sign-in form.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/register-desktop.png" alt="Registration page" width="100%" />
      <br /><sub><strong>Registration</strong> — public attendee account creation.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/organizer-dashboard-desktop.png" alt="Organizer dashboard" width="100%" />
      <br /><sub><strong>Organizer dashboard</strong> — scoped event counts, registration, and capacity metrics.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/organizer-analytics-desktop.png" alt="Organizer analytics charts" width="100%" />
      <br /><sub><strong>Organizer analytics</strong> — status distributions and per-event registration charts.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/organizer-events-desktop.png" alt="Organizer event management" width="100%" />
      <br /><sub><strong>Organizer event management</strong> — lifecycle filters and management actions.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/event-create-desktop.png" alt="Create event form" width="100%" />
      <br /><sub><strong>Create event</strong> — organizer event form with validation.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/event-edit-desktop.png" alt="Edit event form" width="100%" />
      <br /><sub><strong>Edit event</strong> — update event details, image URLs, and lifecycle actions.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/admin-dashboard-desktop.png" alt="Admin dashboard" width="100%" />
      <br /><sub><strong>Admin dashboard</strong> — platform-wide user, event, and registration metrics.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/admin-users-desktop.png" alt="Admin user management" width="100%" />
      <br /><sub><strong>Admin user management</strong> — search, filters, roles, and account status.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/admin-events-desktop.png" alt="Admin event management" width="100%" />
      <br /><sub><strong>Admin event management</strong> — platform-wide event moderation actions.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/admin-registrations-desktop.png" alt="Admin registration management" width="100%" />
      <br /><sub><strong>Admin registration management</strong> — platform-wide registration records and statuses.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/admin-categories-desktop.png" alt="Admin category management" width="100%" />
      <br /><sub><strong>Admin category management</strong> — create, edit, and delete event categories.</sub>
    </td>
  </tr>
</table>

### Mobile

<table>
  <tr>
    <td width="25%" valign="top">
      <img src="docs/screenshots/landing-mobile.png" alt="Mobile landing page" width="100%" />
      <br /><sub><strong>Landing</strong></sub>
    </td>
    <td width="25%" valign="top">
      <img src="docs/screenshots/events-mobile.png" alt="Mobile event discovery" width="100%" />
      <br /><sub><strong>Event discovery</strong></sub>
    </td>
    <td width="25%" valign="top">
      <img src="docs/screenshots/organizer-dashboard-mobile.png" alt="Mobile organizer dashboard" width="100%" />
      <br /><sub><strong>Organizer dashboard</strong></sub>
    </td>
    <td width="25%" valign="top">
      <img src="docs/screenshots/admin-dashboard-mobile.png" alt="Mobile admin dashboard" width="100%" />
      <br /><sub><strong>Admin dashboard</strong></sub>
    </td>
  </tr>
</table>

## Local installation

Prerequisites:

- Python 3.11 or newer (verified locally with Python 3.14)
- Node.js 20 or newer (verified locally with Node 22)
- npm
- PostgreSQL for normal local development (tests use isolated in-memory SQLite)

Clone or open the project directory, then configure backend and frontend separately.

## Backend setup

PowerShell (Windows):

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
Copy-Item .env.example .env
# Edit .env with local PostgreSQL credentials and a local JWT secret.
uvicorn app.main:app --reload
```

Bash (macOS/Linux):

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env
# Edit .env with local PostgreSQL credentials and a local JWT secret.
uvicorn app.main:app --reload
```

Health check: `http://localhost:8000/api/v1/health`

## Frontend setup

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

App URL: `http://localhost:5173`

The Vite dev server proxies `/api` to `http://localhost:8000` and also uses `VITE_API_BASE_URL`.

## Environment variables

Only placeholder templates are tracked. Never commit real `.env` files or credentials.

| Variable | Location | Purpose |
| --- | --- | --- |
| `APP_NAME` | backend | API display name |
| `APP_VERSION` | backend | API version |
| `APP_ENV` | backend | `development` or `production`; production enables strict safety checks |
| `API_V1_PREFIX` | backend | API route prefix, default `/api/v1` |
| `DATABASE_URL` | backend | PostgreSQL connection URL. Development must target `gatherly_dev_db`; production must use PostgreSQL with a `gatherly_*` database and real credentials |
| `TEST_DATABASE_URL` | backend | Dedicated `gatherly_test_db` URL; tests may also use in-memory SQLite |
| `DEMO_DATABASE_URL` | backend | Dedicated `gatherly_demo_db` URL for approved demo operations |
| `JWT_SECRET_KEY` | backend | JWT signing secret. Production requires 32+ characters and rejects placeholder values |
| `JWT_ALGORITHM` | backend | Allowed values: `HS256`, `HS384`, `HS512` |
| `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` | backend | Access token lifetime, default 30 |
| `CORS_ORIGINS` | backend | Comma-separated exact frontend origins. Wildcards are rejected; production requires `https://` and non-local hosts |
| `ALLOWED_HOSTS` | backend | Comma-separated trusted Host headers. Production rejects wildcards and local hosts |
| `RATE_LIMIT_ENABLED` | backend | Enables per-process rate limiting; must be true in production |
| `RATE_LIMIT_LOGIN` / `RATE_LIMIT_LOGIN_WINDOW_SECONDS` | backend | Login limit and window, default 10 requests per 300 seconds |
| `RATE_LIMIT_REGISTER` / `RATE_LIMIT_REGISTER_WINDOW_SECONDS` | backend | Signup limit and window, default 5 requests per 3600 seconds |
| `RATE_LIMIT_BOOKING` / `RATE_LIMIT_BOOKING_WINDOW_SECONDS` | backend | Booking limit and window, default 30 requests per 60 seconds |
| `RATE_LIMIT_DISCOVERY` / `RATE_LIMIT_DISCOVERY_WINDOW_SECONDS` | backend | Public discovery limit and window, default 300 requests per 60 seconds |
| `DB_POOL_SIZE`, `DB_MAX_OVERFLOW`, `DB_POOL_RECYCLE_SECONDS`, `DB_POOL_TIMEOUT_SECONDS` | backend | Production PostgreSQL pool settings |
| `VITE_API_BASE_URL` | frontend | API base URL including `/api/v1`. Required for production builds; production requests fail clearly if missing |

Production templates:

- Backend: `backend/.env.production.example`
- Frontend: `frontend/.env.production.example`

## Database setup

Gatherly uses separate PostgreSQL databases:

- `gatherly_dev_db` for local development
- `gatherly_test_db` for dedicated automated tests
- `gatherly_demo_db` for approved demo use

Database safety guards fail closed:

- Development engine creation accepts only PostgreSQL database `gatherly_dev_db`.
- Test engine creation accepts only `gatherly_test_db` or isolated in-memory SQLite.
- Demo validation accepts only `gatherly_demo_db`.
- Production validation accepts only PostgreSQL with a `gatherly_*` database and non-placeholder credentials.

Do not point Gatherly at Inkspire, Stockwise, or any unrelated database.

## Alembic migration commands

Run commands from `backend/` with the virtual environment active and `DATABASE_URL` configured.

```powershell
cd backend
alembic heads
alembic current
alembic upgrade head
alembic history
```

Demo target (only when intentionally working on the demo database):

```powershell
alembic -x target=demo upgrade head
```

Offline SQL preview (does not connect to a database):

```powershell
alembic upgrade head --sql
```

Migration revisions:

- `0001_initial_schema` — initial six-table schema, constraints, indexes
- `0002_add_reg_cancelled_at` — adds `event_registrations.cancelled_at`

Online migrations in production use the production database URL validator. Do not run migrations against `gatherly_dev_db`, `gatherly_test_db`, or `gatherly_demo_db` as part of a production deployment.

## Testing instructions

Backend:

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m ruff check app tests
```

Frontend:

```powershell
cd frontend
npm test
npm run lint
npm run build
```

Backend tests use isolated in-memory SQLite with foreign keys enabled. Tests never touch project PostgreSQL databases. The current suite contains 97 backend tests across 9 files and 35 frontend tests across 7 files.

## API documentation

When the backend is running:

- Swagger UI: `/docs`
- ReDoc: `/redoc`
- OpenAPI JSON: `/openapi.json`
- Health check: `/api/v1/health`
- Root metadata: `/`

Main endpoint groups under `/api/v1`:

- `/auth`: register, login, current user
- `/events`: discovery, details, availability, images, management, scoped analytics
- `/registrations`: create, my registrations, details, cancel, reactivate
- `/categories`: public list, admin create/update/delete
- `/admin`: dashboard, users, registrations
- `/health`: liveness check

All protected endpoints require `Authorization: Bearer <token>`. Errors use JSON `{"detail": "..."}` responses.

## Render deployment

No Render service has been created, no deployment URLs are hardcoded, and no live deployment has been tested.

- Root directory: `backend`
- Python runtime: set `PYTHON_VERSION` to a supported 3.11+ version such as `3.12.8`
- Build command: `pip install -r requirements.txt`
- Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Health check path: `/api/v1/health`
- Pre-deploy migration command: `alembic upgrade head`
- Environment variables: copy keys from `backend/.env.production.example` and fill real values, including an exact production `CORS_ORIGINS` value and a random `JWT_SECRET_KEY`

## Vercel deployment

No Vercel project has been created and no live deployment has been tested.

- Root directory: `frontend`
- Framework preset: Vite
- Build command: `npm run build`
- Output directory: `dist`
- Environment variable: `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api/v1`
- `frontend/vercel.json` provides the SPA rewrite to `/index.html`

See [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md) for the full Render and Vercel checklist.

## Security notes

- Passwords are hashed with Argon2id. Password hashes are never returned by APIs.
- Access tokens are signed JWTs with required `sub`, `iat`, `exp`, and `type` claims. Only allow-listed HMAC algorithms are accepted.
- Authentication checks the database user and requires `is_active = true` on every protected request.
- Login failures use a generic error for unknown email and wrong password. Dummy Argon2 verification reduces timing differences for unknown accounts.
- Authorization is enforced on the server for every role, event ownership, registration ownership, and admin-only route. Frontend route guards are only a UX layer.
- Production startup fails closed when JWT secrets, CORS origins, trusted hosts, database URLs, or rate limiting are unsafe.
- Rate limiting is implemented in process memory. It limits repeated requests per client host per server process. It is not distributed across multiple workers or instances.
- Input validation uses Pydantic schemas with extra fields forbidden on sensitive request models. Search input escapes SQL LIKE wildcards, and SQLAlchemy uses parameterized queries.
- Event image URLs accept only `http` and `https` URLs. The server does not fetch remote images.
- The frontend uses React escaping and does not render raw HTML (`dangerouslySetInnerHTML` is not used).
- JWTs are stored in browser `localStorage` for the existing Bearer-token contract. This keeps the existing API behavior but means any XSS vulnerability could expose a token. Strict output escaping and a Content Security Policy at the hosting layer are recommended.
- Error responses do not expose stack traces or SQL details. Unexpected errors return generic JSON messages.
- Never commit `.env` files, secrets, database passwords, or tokens.

## Known limitations

- Registration trend charts are not available because `EventRegistration` lacks an immutable creation timestamp and reactivation overwrites `registered_at`. Adding one requires an approved migration.
- Rate limiting is per process only. With multiple Uvicorn workers or multiple Render instances, limits are not shared. Use a shared store such as Redis if distributed rate limiting is required.
- JWTs are stored in `localStorage`; there is no refresh-token rotation or server-side token revocation list. Deactivating a user blocks new authenticated requests because the user record is checked each time.
- There is no email verification, password reset flow, or multi-factor authentication in the current application scope.
- Event images are external URLs. Organizers control image hosts, and the backend does not proxy or scan remote images.
- Admin creation of events can assign an event to any existing user ID; there is no separate organizer-role check on that admin-only field.
- No live PostgreSQL environment was available during validation. Alembic migrations were verified with offline SQL generation and revision checks, not against a temporary live PostgreSQL server.
- No live Render or Vercel deployment has been created, so post-deployment smoke checks remain pending.
- Screenshots were captured with temporary seeded verification data in an isolated in-memory database. They are not live production data.

## Internship information

- **Intern ID:** CIS1077
- **Project:** Gatherly — Event Management Portal
- **Organization:** CODTECH
- **Duration:** 4 Weeks
