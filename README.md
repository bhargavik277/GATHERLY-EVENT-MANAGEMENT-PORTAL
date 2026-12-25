# Gatherly — Event Management Portal

**Gatherly** is a full‑stack event management portal that enables users to discover events, register, manage registrations, and administer events and platform users. The project is built as a monorepo with a React 19 + Vite frontend and a FastAPI/PostgreSQL backend. It is intended for local development and internship evaluation only; no live deployment has been created.

---

## 📚 Internship Information

| Item | Details |
|------|---------|
| **Organization** | CODTECH |
| **Intern ID** | CIS1077 |
| **Duration** | 4 Weeks |
| **Project** | Gatherly — Event Management Portal |

---

## 📖 Project Overview

Gatherly supports three account roles with server‑side authorization:

- **Attendees** discover published events, book seats, cancel registrations, and track their registrations.
- **Organizers** create and manage their own events across the full lifecycle, view attendee rosters, and use scoped analytics.
- **Administrators** manage platform users, categories, events, registrations, and platform‑wide metrics.

All business rules (capacity limits, registration deadlines, event ownership, account state, role checks) are enforced by the backend. The frontend presents clear loading, empty, error, and success states for API operations.

---

## ⚠️ Problem Statement and Objectives

The goal was to deliver a functional event‑management system that:

- Provides public event discovery with search, category, location, date, and availability filters.
- Supports role‑based CRUD for events (create, edit, publish, cancel, delete).
- Allows attendees to register, view, and cancel their own registrations.
- Gives organizers a dashboard with lifecycle management and analytics.
- Enables admins to manage users, categories, events, and registrations at platform scale.
- Includes automated tests (backend 97, frontend 35) and quality checks (Ruff, ESLint, production build).

---

## ✨ Key Features

- Public landing page and event discovery (search, filters, sorting, pagination).
- Event detail page with image gallery, venue, capacity, registration deadline, and live seat availability.
- Attendee registration and cancellation with confirmation dialogs and duplicate‑booking protection.
- “My Registrations” page with status filters.
- Organizer dashboard (eight aggregate metrics, four accessible charts) and event management (DRAFT, PUBLISHED, CANCELLED, COMPLETED) with filtering, search, sorting, pagination, and lifecycle actions.
- Admin dashboard (ten platform‑wide metrics), user management (activation, deactivation, role changes, self/last‑admin safeguards), category, event, and registration management.
- Accessible dialogs with focus trapping, Escape‑close, and focus restoration.
- Reduced‑motion support and an application error boundary.
- Environment‑driven CORS, trusted hosts, production configuration validation, and per‑process rate limiting.

---

## 👥 Role‑Based Access Control

| Capability | ATTENDEE | ORGANIZER | ADMIN |
|------------|----------|-----------|-------|
| Browse published events and availability | Yes | Yes | Yes |
| Register for an event | Yes | No | No |
| View / cancel own registration | Yes | No | No |
| Create events | No | Yes (owned) | Yes (platform‑wide) |
| Edit, publish, cancel, delete own events | No | Own only | Any event |
| View event attendee roster | No | Owning events only | Any event |
| View organizer dashboard analytics | No | Own scope | Platform scope |
| Manage categories | No | No | Yes |
| Manage users, roles, and account state | No | No | Yes |
| View platform admin dashboard and registrations | No | No | Yes |
| Public registration always creates an ATTENDEE account. Extra `role` fields are rejected by the request schema.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|-------|--------------|
| **Frontend** | React 19, Vite 6, JavaScript, Tailwind CSS v4, React Router v7, Framer Motion, Lucide React, Vitest, React Testing Library, ESLint |
| **Backend** | FastAPI, Uvicorn, SQLAlchemy 2.x, PostgreSQL with psycopg 3, Alembic, Pydantic v2, pydantic‑settings, PyJWT, Argon2id via argon2‑cffi, pytest, HTTPX, Ruff |
| **Charts** | Custom accessible SVG/CSS components (no Recharts) |
| **Motion library** | Frontend `lib/motion.js` with shared easing/transition tokens; `CountUp.jsx` and `Reveal.jsx` components |
| **Image handling** | Local category‑specific photographs under `frontend/public/images/events/*.jpg`; `EventPhoto.jsx` with fallback‑on‑error logic |

---

## 📸 Screenshots and Output Images

All screenshots were captured from the running Gatherly application during local validation. The backend used an isolated in‑memory SQLite database with seeded verification data; the frontend used the real Vite application. No screenshot is a mockup or generated illustration.

### Desktop

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/landing-desktop.png" alt="Gatherly landing page" width="100%" />
      <br /><sub><strong>Landing page</strong> — hero section with featured event photography and upcoming live events.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/events-discovery-desktop.png" alt="Event discovery page" width="100%" />
      <br /><sub><strong>Public event discovery</strong> — populated event cards with category photographs, search, filters, sorting, and availability.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/event-detail-desktop.png" alt="Event details page" width="100%" />
      <br /><sub><strong>Event details</strong> — cover photograph, schedule, venue, capacity, and registration action.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/my-registrations-desktop.png" alt="Attendee My Registrations page" width="100%" />
      <br /><sub><strong>My Registrations</strong> — confirmed and cancelled registration states.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/login-desktop.png" alt="Login page" width="100%" />
      <br /><sub><strong>Login</strong> — JWT sign‑in form.</sub>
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
      <br /><sub><strong>Organizer analytics</strong> — status distributions and per‑event registration charts.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/organizer-events-desktop.png" alt="Organizer event management" width="100%" />
      <br /><sub><strong>Organizer event management</strong> — event list with cover photographs, lifecycle status, and management actions.</sub>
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
      <br /><sub><strong>Admin dashboard</strong> — platform‑wide user, event, and registration metrics.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/admin-users-desktop.png" alt="Admin user management" width="100%" />
      <br /><sub><strong>Admin user management</strong> — search, filters, roles, and account status.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/admin-events-desktop.png" alt="Admin event management" width="100%" />
      <br /><sub><strong>Admin event management</strong> — platform-wide event list with cover photographs and moderation actions.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/admin-registrations-desktop.png" alt="Admin registration management" width="100%" />
      <br /><sub><strong>Admin registration management</strong> — platform‑wide registration records and statuses.</sub>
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

---

## 🏗️ Application Architecture

```
Browser
  │
  ├── React 19 SPA (Vite build, React Router, AuthContext, API client)
  │        │ HTTPS JSON + Bearer JWT
  │        ▼
  └── FastAPI API (/api/v1)
       ├── Routing and Pydantic request/response schemas
       ├── Auth dependencies: JWT validation, active‑user check, RBAC
       ├── Rate‑limit dependencies (per‑process, per‑client)
       ├── Service layer: auth, events, registrations, admin, categories, images
       └── SQLAlchemy 2.x ORM
                │
                ▼
          PostgreSQL (Alembic‑managed schema)
```

No live Render/Vercel deployment has been created; the repository only documents the local development flow.

---

## 📁 Project Folder Structure

```
gatherly-event-management-portal/
├── .env.example                     # Root development environment template
├── .gitignore
├── README.md
├── DEPLOYMENT_CHECKLIST.md
├── SUBMISSION_CHECKLIST.md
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

---

## 🗃️ Database Design and Relationships

- **PostgreSQL** databases: `gatherly_dev_db` (local development), `gatherly_test_db` (dedicated automated tests), `gatherly_demo_db` (approved demo use).
- **Safety guards** enforce database name acceptance at engine creation:
  - Development → only `gatherly_dev_db`.
  - Test → only `gatherly_test_db` or isolated in‑memory SQLite.
  - Demo → only `gatherly_demo_db`.
  - Production → only PostgreSQL with a `gatherly_*` database and non‑placeholder credentials.
- **Tables & core relationships** (simplified):
  - `users` – stores `email`, `hashed_password` (Argon2id), `is_active`, `role` (ATTENDEE/ORGANIZER/ADMIN).
  - `events` – `title`, `slug`, `description`, `venue`, `city`, `start_datetime`, `end_datetime`, `registration_deadline`, `total_capacity`, `status` (DRAFT/PUBLISHED/CANCELLED/COMPLETED), `organizer_id` → FK to `users`.
  - `categories` – `name`, `slug`; many‑to‑many with `events` via a join table.
  - `event_registrations` – `user_id` → FK to `users`, `event_id` → FK to `events`, `status` (CONFIRMED/CANCELLED), `registered_at`, `cancelled_at`.
  - `images` – stores image URL and alt text per event; references local `frontend/public/images/events/*.jpg`.
- All migrations are managed with **Alembic**; initial schema (`0001_initial_schema`) and subsequent add (`0002_add_reg_cancelled_at`).

---

## 🌐 API Overview

The API is organized under the prefix `/api/v1`. When the backend is running, interactive documentation is available at `/docs` (Swagger UI) and `/redoc` (ReDoc).

### Endpoint Groups

| Group | Base Path | Description |
|-------|-----------|-------------|
| **Auth** | `/auth` | Register (attendee), login, current user (`/me`). |
| **Events** | `/events` | Discovery (`/`), detail (`/{id}`), manage (`/manage`, `/manage/analytics`), publish (`/{id}/publish`), cancel (`/{id}/cancel`), images (`/{id}/images`, `/{event_id}/images/{image_id}`), registrations (`/{event_id}/registrations`), availability (`/{event_id}/availability`). |
| **Registrations** | `/registrations` | Create, my registrations, detail, cancel. |
| **Categories** | `/categories` | Public list, admin create/update/delete. |
| **Admin** | `/admin` | Dashboard, users, registrations. |
| **Health** | `/health` | Liveness check. |

All protected endpoints require `Authorization: Bearer <token>`. Error responses use JSON `{"detail": "..."}`.

---

## 🛠️ Local Installation and Setup

### Prerequisites

- Python 3.11 or newer (verified with Python 3.14).
- Node.js 20 or newer (verified with Node 22) and `npm`.
- PostgreSQL for normal local development (tests use isolated in‑memory SQLite).

### Backend Setup

**PowerShell (Windows)**

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
Copy-Item .env.example .env
# Edit .env with local PostgreSQL credentials and a local JWT secret.
uvicorn app.main:app --reload
```

**Bash (macOS/Linux)**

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

### Frontend Setup

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

App URL: `http://localhost:5173`

The Vite dev server proxies `/api` to `http://localhost:8000` and also uses `VITE_API_BASE_URL`.

### Environment Variables

Only placeholder templates are tracked; never commit real `.env` files or credentials.

| Variable | Location | Purpose |
|----------|----------|---------|
| `APP_NAME` | backend | API display name |
| `APP_VERSION` | backend | API version |
| `APP_ENV` | backend | `development` or `production`; production enables strict safety checks |
| `API_V1_PREFIX` | backend | API route prefix, default `/api/v1` |
| `DATABASE_URL` | backend | PostgreSQL connection URL. Development must target `gatherly_dev_db`; production must use PostgreSQL with a `gatherly_*` database and real credentials |
| `TEST_DATABASE_URL` | backend | Dedicated `gatherly_test_db` URL; tests may also use in‑memory SQLite |
| `DEMO_DATABASE_URL` | backend | Dedicated `gatherly_demo_db` URL for approved demo operations |
| `JWT_SECRET_KEY` | backend | JWT signing secret. Production requires 32+ characters and rejects placeholder values |
| `JWT_ALGORITHM` | backend | Allowed values: `HS256`, `HS384`, `HS512` |
| `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` | backend | Access token lifetime, default 30 |
| `CORS_ORIGINS` | backend | Comma‑separated exact frontend origins. Wildcards are rejected; production requires `https://` and non‑local hosts |
| `ALLOWED_HOSTS` | backend | Comma‑separated trusted Host headers. Production rejects wildcards and local hosts |
| `RATE_LIMIT_ENABLED` | backend | Enables per‑process rate limiting; must be `true` in production |
| `RATE_LIMIT_LOGIN` / `RATE_LIMIT_LOGIN_WINDOW_SECONDS` | backend | Login limit and window, default 10 requests per 300 seconds |
| `RATE_LIMIT_REGISTER` / `RATE_LIMIT_REGISTER_WINDOW_SECONDS` | backend | Signup limit and window, default 5 requests per 3600 seconds |
| `RATE_LIMIT_BOOKING` / `RATE_LIMIT_BOOKING_WINDOW_SECONDS` | backend | Booking limit and window, default 30 requests per 60 seconds |
| `RATE_LIMIT_DISCOVERY` / `RATE_LIMIT_DISCOVERY_WINDOW_SECONDS` | backend | Public discovery limit and window, default 300 requests per 60 seconds |
| `DB_POOL_SIZE`, `DB_MAX_OVERFLOW`, `DB_POOL_RECYCLE_SECONDS`, `DB_POOL_TIMEOUT_SECONDS` | backend | Production PostgreSQL pool settings |
| `VITE_API_BASE_URL` | frontend | API base URL including `/api/v1`. Required for production builds; production requests fail clearly if missing |

Production templates:

- Backend: `backend/.env.production.example`
- Frontend: `frontend/.env.production.example`

### Alembic Migration Commands

Run from `backend/` with the virtual environment active and `DATABASE_URL` configured.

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

- `0001_initial_schema` — initial six‑table schema, constraints, indexes
- `0002_add_reg_cancelled_at` — adds `event_registrations.cancelled_at`

---

## 👤 Development Demo Accounts

The seed script (`backend/scripts/seed_dev_data.py`) creates the following **fictional** development accounts. They are **local‑only** and must not be used in any production environment.

| Role | Email | Password |
|------|-------|----------|
| ADMIN | `admin@gatherly.local` | `DemoAdmin123!` |
| ORGANIZER (1) | `organizer1@gatherly.local` | `DemoOrganizer123!` |
| ORGANIZER (2) | `organizer2@gatherly.local` | `DemoOrganizer123!` |
| ATTENDEE | `attendee@gatherly.local` | `DemoAttendee123!` |

- Passwords are hashed with **Argon2id** before storage; the plaintext values above are only for local development login.
- These accounts are created idempotently; running the seed script a second time produces no duplicates.
- The script also prints the API endpoints to verify the accounts:

```
GET http://localhost:8000/api/v1/events/      (published events)
POST http://localhost:8000/api/v1/auth/login  (any demo user)
```

---

## 🌱 Development Seed Data

The seed script populates `gatherly_dev_db` with:

- **14 fictional events** spanning technology conferences, AI/ML workshops, UI/UX design, entrepreneurship/startups, networking meetups, music/cultural, educational/community themes.
- **8 categories** matching the event types.
- **14 event photographs** referencing local files `frontend/public/images/events/*.jpg`.
- Events are first created in **DRAFT** status and then published via the existing `publish_event` service, making them visible through the public discovery API.

The script validates that `DATABASE_URL` points at `gatherly_dev_db` before any writes, and it is **idempotent** – running it twice creates zero new rows.

**Run seed (from the backend directory with the virtual environment active):**

```powershell
cd backend
.venv\Scripts\activate
python scripts/seed_dev_data.py
```

---

## 🧪 Testing and Quality Verification

| Suite | Result |
|-------|--------|
| **Backend `pytest`** | 97 passed (9 files) |
| **Backend `ruff check`** | All checks passed |
| **Frontend `npm test`** | 35 passed (7 test files) |
| **Frontend `npm run lint`** | Clean |
| **Frontend `npm run build`** | Production build succeeded in ~11 s, no errors |

All tests use isolated in‑memory SQLite; they never touch the project PostgreSQL databases.

---

## 🔒 Security Considerations

- Passwords are hashed with **Argon2id**; hashes are never returned by APIs.
- Access tokens are signed **JWTs** with required `sub`, `iat`, `exp`, and `type` claims; only allow‑listed HMAC algorithms are accepted.
- Authentication checks the database user and requires `is_active = true` on every protected request.
- Login failures use a generic error for unknown email and wrong password; dummy Argon2 verification reduces timing differences for unknown accounts.
- Authorization is enforced on the server for every role, event ownership, registration ownership, and admin‑only route. Frontend route guards are only a UX layer.
- Production startup fails closed when JWT secrets, CORS origins, trusted hosts, database URLs, or rate limiting are unsafe.
- Rate limiting is implemented in process memory; it limits repeated requests per client host per server process but is **not distributed** across multiple workers/instances.
- Input validation uses Pydantic schemas with extra fields forbidden on sensitive request models. SQL LIKE wildcards are escaped, and SQLAlchemy uses parameterized queries.
- Event image URLs accept only `http` and `https` URLs; the server does not fetch remote images.
- The frontend uses React escaping and does not render raw HTML (`dangerouslySetInnerHTML` is not used).
- JWTs are stored in browser `localStorage` for the existing Bearer‑token contract. Strict output escaping and a Content Security Policy at the hosting layer are recommended.
- Error responses do not expose stack traces or SQL details; unexpected errors return generic JSON messages.
- **Never commit `.env` files, secrets, database passwords, or tokens.**

---

## ⚠️ Known Limitations

- Registration trend charts are unavailable because `EventRegistration` lacks an immutable creation timestamp; reactivation overwrites `registered_at`. Adding one requires an approved migration.
- Rate limiting is per process only; with multiple Uvicorn workers or multiple Render instances limits are not shared. Use a shared store (e.g., Redis) if distributed rate limiting is required.
- JWTs are stored in `localStorage`; there is no refresh‑token rotation or server‑side token revocation list. Deactivating a user blocks new authenticated requests because the user record is checked each time.
- No email verification, password‑reset flow, or multi‑factor authentication in the current scope.
- Event images are external URLs; organizers control image hosts, and the backend does not proxy or scan remote images.
- Admin creation of events can assign an event to any existing user ID; there is no separate organizer‑role check on that admin‑only field.
- No live PostgreSQL environment was available during validation. Alembic migrations were verified with offline SQL generation and revision checks, not against a temporary live PostgreSQL server.
- No live Render or Vercel deployment has been created, so post‑deployment smoke checks remain pending.
- Screenshots were captured with temporary seeded verification data in an isolated in‑memory database; they are not live production data.

---

## 👨‍💻 Author / Project Information

- **Project:** Gatherly — Event Management Portal  
- **Intern ID:** CIS1077  
- **Organization:** CODTECH  
- **Duration:** 4 Weeks  
- **Repository:** <https://github.com/bhargavik277/GATHERLY-EVENT-MANAGEMENT-PORTAL>  

---

*End of README*