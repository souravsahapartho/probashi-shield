# Architecture

Probashi Shield has three parts: a static Bangla-first website, a FastAPI backend, and the ML work that feeds both.

```
Phone browser
  ├─ static pages, CSS, JS (Vercel)          ── service worker keeps guides, tracker and cost check offline
  ├─ OCR and risk score run in the browser   ── tesseract.js + js/risk.js, no photo leaves the phone
  └─ /py/* calls ──► FastAPI on Render ──► TiDB Cloud (MySQL) or Postgres via DATABASE_URL
                                         └─ SQLite for local work and tests
Partners ──X-API-Key──► /api/partner/v1 (same backend)
```

## Frontend

- Plain HTML, CSS and JavaScript, no framework. Each page loads `js/app.js` (shared helpers, sign-in state, toasts, modals, icons) and one small page script in `js/p/`.
- `scripts/stamp.js` adds a content hash to every CSS and JS link, so those files can be cached for a year.
- Fonts are self-hosted woff2 subsets; the Bangla font is preloaded.
- `sw.js`: network-first for pages, cache-first for hashed assets, fonts, audio and the OCR engine. API calls are never cached by the service worker.
- `PS.online()` checks `/health` once every two minutes. Pages that need the server show a clear "needs the server" state when it is missing, and the core tools fall back to the bundled sample data, labelled as sample.

## Backend (`/backend`)

- FastAPI, SQLAlchemy 2, Alembic migrations (`backend/migrations`), pydantic settings from `.env`.
- Roles: worker, agency, NGO and admin. Sessions are random tokens stored hashed; passwords are hashed.
- Routers: `auth`, `agencies`, `costs`, `reports`, `receipts`, `tracker`, `scans`, `feedback`, `admin`, `agency` (portal and sandbox plan), `ngo` (dashboard and keys), `partner` (public API), `impact`, `health`.
- Protection: failed logins slow down after 8 tries in 15 minutes, signups are limited per address, request bodies over 6 MB are refused, uploads are checked by their first bytes, and partner keys have per-minute and daily limits.
- Small-group hiding: any count from 1 to 4 is returned as `null` on the NGO dashboard, the partner stats and the impact page.
- Every admin decision is written to `audit_log`.

## Data

| Table | What it holds |
| --- | --- |
| `agencies`, `import_runs` | The BMET licence list as imported from CSV, with source and date |
| `cost_references` | Reference migration costs per country |
| `users`, `auth_sessions` | Accounts and sign-in sessions |
| `reports`, `report_photos` | Fraud reports and their proof photos |
| `receipts`, `tracker_steps`, `scans` | A worker's receipt book, tracker progress and scan history |
| `risk_feedback` | Corrections to the risk score, with no account attached |
| `agency_claims`, `agency_documents` | Agency licence claims and papers for review |
| `subscriptions`, `sandbox_payments` | Profile Plus plans, sandbox only |
| `api_keys`, `api_usage` | Partner keys (hashed) and daily call counts |
| `audit_log` | Who did what in admin and key management |

## ML (`/ml`)

- `ml/ocr`: image clean-up shared with the browser, and the accuracy test.
- `ml/risk`: our dataset, training script, metrics and the scorer that matches `js/risk.js`.
- Details and numbers are in [AI.md](../AI.md).

## Testing and CI

GitHub Actions runs ruff and pytest for the backend, a TiDB check, the Node API tests, the ML tests, and Playwright at 360, 768, 1366 and 1920 px wide.
