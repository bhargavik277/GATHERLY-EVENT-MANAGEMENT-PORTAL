# Gatherly — Event Management Portal

Gatherly is a full‑stack event management portal for discovering events, managing registrations, and running organizer and platform administration workflows. It is built as a monorepo with a React/Vite frontend and a FastAPI/PostgreSQL backend.

## Internship Information

| Item | Details |
|------|---------|
| Organization | CODTECH |
| Intern ID | CIS1077 |
| Duration | 4 Weeks |
| Project | Gatherly — Event Management Portal |

## Project overview

Gatherly supports three account roles with server‑side authorization:

- **Attendees** discover published events, book seats, cancel registrations, and track their registrations.
- **Organizers** create and manage their own events across the full lifecycle, view attendee rosters, and use scoped analytics.
- **Administrators** manage platform users, categories, events, registrations, and platform‑wide metrics.

All business rules (capacity limits, registration deadlines, event ownership, account state, role checks) are enforced by the backend. The frontend presents clear loading, empty, error, and success states for API operations.

## Key features

- Public landing page and published‑event discovery with search, category, location, date, availability filters, sorting, and pagination.
- Event details with image gallery, registration deadline, live seat availability, and attendee actions.
- Attendee registration and cancellation with confirmation dialogs and duplicate/overbooking protection.
- Attendee “My Registrations” page with status filters.
- Organizer dashboard with eight scoped aggregate metrics and four accessible charts.
- Organizer event management across DRAFT, PUBLISHED, CANCELLED, and COMPLETED events, with filtering, search, sorting, pagination, and lifecycle actions.
- Event create/edit forms, event image URL management, and attendee roster views.
- Admin dashboard with ten platform‑wide metrics.
- Admin user management with activation, deactivation, role changes, and self/last‑admin safeguards.
- Admin category, event, and registration management.
- Scoped organizer/admin analytics endpoint using constant‑count aggregate queries.
- Environment‑driven CORS, trusted hosts, production configuration validation, and per‑process rate limiting.
- Accessible dialogs with focus trapping, Escape close, and focus restoration.
- Reduced‑motion support and an application error boundary.

## User roles and permissions

| Capability | ATTENDEE | ORGANIZER | ADMIN |
| --- | --- | --- | --- |
| Browse published events and availability | Yes | Yes | Yes |
| Register for an event | Yes | No | No |
| View/cancel own registration | Yes | No | No |
| Create events | No | Yes, owned | Yes, platform‑wide |
| Edit, publish, cancel, delete own events | No | Own only | Any event |
| View event attendee roster | No | Owning events only | Any event |
| View organizer dashboard analytics | No | Own scope | Platform scope |
| Manage categories | No | No | Yes |
| Manage users, roles, and account state | No | No | Yes |
| View platform admin dashboard and registrations | No | No | Yes |

Public registration always creates an ATTENDEE account. Extra fields such as `role` are rejected by the request schema.

## Technology stack

**Frontend:** React 19, Vite 6, JavaScript, Tailwind CSS v4, React Router v7, Framer Motion, Lucide React, Vitest, React Testing Library, ESLint.

**Backend:** FastAPI, Uvicorn, SQLAlchemy 2.x, PostgreSQL with psycopg 3, Alembic, Pydantic v2, pydantic‑settings, PyJWT, Argon2id via argon2‑cffi, pytest, HTTPX, Ruff.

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
           ├── Auth dependencies: JWT validation, active‑user check, RBAC
           ├── Rate‑limit dependencies (per‑process, per‑client)
           ├── Service layer: auth, events, registrations, admin, categories, images
           └── SQLAlchemy 2.x ORM
                    │
                    ▼
              PostgreSQL (Alembic‑managed schema)
```

Development validation used `gatherly_dev_db` with Alembic migrations applied. Automated tests use isolated in‑memory SQLite and do not modify project PostgreSQL databases.

## Project folder structure

```text
gatherly-event-management-portal/
├── .env.example                     # Root development environment template
├── .gitignore
├── README.md
├── DEPLOYMENT_CHECKLIST.md          # Production checklist
├── SUBMISSION_CHECKLIST.md          # Final validation and internship submission status
├── docs/
│   └── screenshots/                 # Application screenshots for README and submission
├── backend/
│   ├── .env.example                 # Development backend template
│   ├── .env.production.example      # Production backend template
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
    ├── vercel.json                  # SPA fallback (optional)
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── components/              # shared UI, charts, layouts, dialogs, ErrorBoundary
        └── pages/                   # public, attendee, organizer, admin pages
```

## Screenshots

Screenshots are from the running application using seeded `gatherly_dev_db` data.

<table align="center" border="0" cellpadding="8" cellspacing="0">
  <tr>
    <td align="center" valign="top"><img src="docs/screenshots/landing-desktop.png" alt="Gatherly landing page" width="420" /><br /><sub><strong>Landing page</strong> — hero section with featured event photography and upcoming live events.</sub></td>
    <td align="center" valign="top"><img src="docs/screenshots/landing-mobile.png" alt="Gatherly landing page mobile" width="150" /><br /><sub><strong>Landing</strong></sub></td>
  </tr>
  <tr>
    <td align="center" valign="top"><img src="docs/screenshots/events-discovery-desktop.png" alt="Gatherly event discovery" width="420" /><br /><sub><strong>Event discovery</strong> — populated event cards with category photographs, search, filters, sorting, and availability.</sub></td>
    <td align="center" valign="top"><img src="docs/screenshots/events-mobile.png" alt="Gatherly event discovery mobile" width="150" /><br /><sub><strong>Event discovery</strong></sub></td>
  </tr>
  <tr>
    <td align="center" valign="top"><img src="docs/screenshots/event-detail-desktop.png" alt="Gatherly event details" width="420" /><br /><sub><strong>Event details</strong> — cover photograph, schedule, venue, capacity, and registration action.</sub></td>
    <td align="center" valign="top"><img src="docs/screenshots/event-detail-mobile.png" alt="Gatherly event details mobile" width="150" /><br /><sub><strong>Event details</strong></sub></td>
  </tr>
  <tr>
    <td align="center" valign="top"><img src="docs/screenshots/organizer-events-desktop.png" alt="Gatherly organizer events" width="420" /><br /><sub><strong>Organizer events</strong> — event list with cover photographs, lifecycle status, and management actions.</sub></td>
    <td align="center" valign="top"><img src="docs/screenshots/organizer-events-mobile.png" alt="Gatherly organizer events mobile" width="150" /><br /><sub><strong>Organizer events</strong></sub></td>
  </tr>
  <tr>
    <td align="center" valign="top"><img src="docs/screenshots/admin-events-desktop.png" alt="Gatherly admin events" width="420" /><br /><sub><strong>Admin events</strong> — platform-wide event list with cover photographs and moderation actions.</sub></td>
    <td align="center" valign="top"><img src="docs/screenshots/admin-events-mobile.png" alt="Gatherly admin events mobile" width="150" /><br /><sub><strong>Admin events</strong></sub></td>
  </tr>
</table>

## Known limitations

- Registration trend charts are unavailable because `EventRegistration` has no immutable creation timestamp and reactivation overwrites `registered_at`. Adding one requires an approved migration.
- Rate limiting is per process and is not shared across workers or instances.
- JWTs are stored in `localStorage`; there is no refresh‑token rotation or revocation list.
- No email verification, password reset, or MFA is included in the current application scope.
- Event images are external HTTP/HTTPS URLs. The backend does not fetch, proxy, or scan them.

## Testing and quality verification

- Backend `pytest`: 97 passed (9 files)
- Frontend `npm test`: 35 passed (7 test files)
- Frontend `npm run lint`: Clean
- Frontend `npm run build`: Production build succeeded in ~8.11 s, no errors
- Development seed data: 14 event image records referencing 9 local photograph files under `frontend/public/images/events/*.jpg`.

---End of README*