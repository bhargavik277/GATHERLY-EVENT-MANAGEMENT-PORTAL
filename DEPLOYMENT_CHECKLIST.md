# Gatherly — Render and Vercel Deployment Checklist

This checklist prepares Gatherly for a later deployment. Stage 13 did not create services, deploy code, or change any live database.

## Legend

- **Safe now:** local or repository-only work that does not affect a live service or database.
- **Changes live services or databases:** perform only when you are ready to create or update production infrastructure.

## 1. Pre-deployment local verification (Safe now)

- [ ] Run backend tests: `cd backend && .venv/Scripts/python.exe -m pytest -q`
- [ ] Run backend lint: `.venv/Scripts/python.exe -m ruff check app tests`
- [ ] Run frontend tests: `cd frontend && npm test`
- [ ] Run frontend lint: `npm run lint`
- [ ] Run production build: `npm run build`
- [ ] Confirm Alembic has one head: `cd backend && alembic heads`
- [ ] Confirm migration SQL generates offline: `alembic upgrade head --sql`
- [ ] Confirm no secrets are tracked: `git status --short` and inspect `.env` ignore rules
- [ ] Decide the real production frontend origin (`https://<your-frontend>.vercel.app`) and backend host (`<your-backend>.onrender.com`)

## 2. PostgreSQL provisioning (Changes live services or databases)

- [ ] Create a Render PostgreSQL instance in the same region as the backend service.
- [ ] Copy the **Internal Database URL**.
- [ ] Confirm the database name starts with `gatherly_` (the production guard rejects other names).
- [ ] Save the URL only in Render environment variables. Never commit it or paste it into documentation.
- [ ] Do not point Gatherly at `gatherly_dev_db`, `gatherly_test_db`, `gatherly_demo_db`, or any Inkspire/Stockwise database.

## 3. Render backend service (Changes live services or databases)

Create a Web Service with these settings:

| Setting | Value |
| --- | --- |
| Root Directory | `backend` |
| Runtime | Python |
| Python version variable | `PYTHON_VERSION=3.12.8` (or another supported 3.11+ version) |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Health Check Path | `/api/v1/health` |
| Pre-Deploy Command | `alembic upgrade head` |

Required environment variables (copy keys from `backend/.env.production.example`):

| Variable | Required value |
| --- | --- |
| `APP_ENV` | `production` |
| `APP_NAME` | `Gatherly API` (or your preferred display name) |
| `APP_VERSION` | Release version such as `1.0.0` |
| `API_V1_PREFIX` | `/api/v1` |
| `DATABASE_URL` | Render Internal Database URL for the `gatherly_*` PostgreSQL database |
| `TEST_DATABASE_URL` | Dedicated test database URL, or a safe placeholder if tests are not run on Render |
| `DEMO_DATABASE_URL` | Dedicated demo database URL, or a safe placeholder if demo migrations are not run on Render |
| `JWT_SECRET_KEY` | Random secret with at least 32 characters. Do not use the development placeholder |
| `JWT_ALGORITHM` | `HS256` (or `HS384`/`HS512`) |
| `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` | `30` (or your chosen lifetime) |
| `CORS_ORIGINS` | Exact Vercel origin, for example `https://<your-frontend>.vercel.app` |
| `ALLOWED_HOSTS` | Exact Render backend host, for example `<your-backend>.onrender.com` |
| `RATE_LIMIT_ENABLED` | `true` (required in production) |
| `RATE_LIMIT_LOGIN` / `RATE_LIMIT_LOGIN_WINDOW_SECONDS` | `10` / `300` (adjust as needed) |
| `RATE_LIMIT_REGISTER` / `RATE_LIMIT_REGISTER_WINDOW_SECONDS` | `5` / `3600` (adjust as needed) |
| `RATE_LIMIT_BOOKING` / `RATE_LIMIT_BOOKING_WINDOW_SECONDS` | `30` / `60` (adjust as needed) |
| `RATE_LIMIT_DISCOVERY` / `RATE_LIMIT_DISCOVERY_WINDOW_SECONDS` | `300` / `60` (adjust as needed) |
| `DB_POOL_SIZE` | `5` |
| `DB_MAX_OVERFLOW` | `10` |
| `DB_POOL_RECYCLE_SECONDS` | `1800` |
| `DB_POOL_TIMEOUT_SECONDS` | `30` |

Notes:

- Production startup fails closed if `JWT_SECRET_KEY`, `CORS_ORIGINS`, `ALLOWED_HOSTS`, `DATABASE_URL`, or rate limiting settings are unsafe.
- Wildcard CORS origins are rejected. Production CORS origins must use `https://` and must not use local development hosts.
- `ALLOWED_HOSTS` must contain the real Render hostname.
- `/api/v1/health` is a liveness check and does not query the database.
- Do not add localhost values to production CORS or allowed hosts.

## 4. Database migration procedure (Changes live services or databases)

- [ ] Back up the database before the first production migration when production data exists.
- [ ] Set `APP_ENV=production` and the production `DATABASE_URL` in the Render service first.
- [ ] Confirm the migration target is the Render PostgreSQL database, not any local or existing project database.
- [ ] Run `alembic upgrade head` as the Render Pre-Deploy Command, or run it once from a secure Render shell with production variables loaded.
- [ ] Verify `alembic current` reports `0002_add_reg_cancelled_at` as head.
- [ ] Do not seed permanent demo data unless explicitly intended.

Offline SQL preview is safe to run locally and does not connect to a database:

```bash
cd backend
alembic upgrade head --sql
```

## 5. Vercel frontend project (Changes live services or databases)

Create a Vercel project with these settings:

| Setting | Value |
| --- | --- |
| Root Directory | `frontend` |
| Framework Preset | Vite |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Install Command | `npm install` |

Environment variables:

| Variable | Required value |
| --- | --- |
| `VITE_API_BASE_URL` | `https://<your-render-service>.onrender.com/api/v1` |

Notes:

- `frontend/vercel.json` rewrites non-asset routes to `/index.html` for React Router SPA routes.
- If `VITE_API_BASE_URL` is missing in a production build, the API client throws a clear configuration error instead of silently calling localhost.
- Vite embeds `VITE_API_BASE_URL` in the client bundle. It must contain only the public API URL and never a secret.
- Redeploy the frontend after changing `VITE_API_BASE_URL`.

## 6. Post-deployment smoke tests (After deployment, read-only checks first)

- [ ] Open `https://<your-backend>.onrender.com/api/v1/health`. It must return `status: "ok"`.
- [ ] Open `https://<your-backend>.onrender.com/docs` and confirm the API documentation loads.
- [ ] Open `https://<your-frontend>.vercel.app` and confirm the landing page loads over HTTPS.
- [ ] Refresh a nested route such as `/events` directly. The Vercel SPA rewrite must serve the app instead of a 404.
- [ ] Confirm browser requests go to the Render API origin and not `localhost`.
- [ ] Register a test attendee account only if you intend to create a real account.
- [ ] Log in and confirm the dashboard loads without console or CORS errors.
- [ ] Check a public discovery request works and an unapproved origin does not receive an `Access-Control-Allow-Origin` header.
- [ ] Verify repeated failed login requests receive `429` with `Retry-After` once the configured limit is reached.
- [ ] Verify admin access is denied (`403`) for organizer and attendee accounts.
- [ ] Check Render logs for startup warnings, but never paste secrets or tokens into issues or reports.

## 7. Post-deployment actions that change production data (Use caution)

- [ ] Create or promote the first administrator account using a controlled procedure. Public registration always creates an ATTENDEE.
- [ ] Create initial categories and real events through the admin/organizer UI.
- [ ] Do not seed demo or test accounts into production unless they are intentional and protected.

## 8. Rollback notes

- Vercel keeps previous deployments; promoting an earlier deployment is the fastest frontend rollback.
- Render can redeploy a previous commit or image.
- Alembic downgrade commands change database schema and can destroy data. Do not run downgrade on production without a tested backup and explicit approval.
- Rate-limit state is in memory and resets on process restart. This is expected for the current single-process limiter.
