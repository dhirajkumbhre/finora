# Finora – Personal Finance Manager

A full-stack personal finance platform: track income and expenses, multiple accounts, monthly and
per-category budgets, savings goals, recurring transactions and reports, with a secure
Firebase-authenticated REST API.

> **Read first: verification status.** This project was written in a sandbox with no network access
> for `npm install`, so the full toolchain (Vite, Express, Vitest, Supertest, React) could not be installed
> or run there. See [Verification status](#verification-status) for exactly what was and was not executed.
> Run the commands in [Quick start](#quick-start) once on your machine to confirm everything on your side.

## Features

- **Auth**: email/password registration, login, logout, Google sign-in, password reset (Firebase Authentication).
- **Dashboard**: total balance, income, expenses, savings and savings rate, budget utilisation, income vs expense chart, category donut, spending trend, recent transactions, upcoming recurring payments, goal progress. Date filters: this week, this month, last month, last 3 months, this year, custom range.
- **Transactions**: add, edit, delete, view details, search, filter (date, category, type, account), sort, paginate, notes and descriptions.
- **Categories**: 12 expense + 6 income system categories (protected) plus your own custom ones.
- **Budgets**: monthly overall and per-category budgets, live progress, remaining amount, alerts at 80% and over 100%.
- **Savings goals**: target, date, contributions, progress, milestone notifications (25/50/75/100%).
- **Recurring transactions**: daily/weekly/monthly/yearly; create, edit, pause, resume, delete; duplicate-proof generation.
- **Accounts**: cash, bank, savings, credit card, other, with computed balances.
- **Reports**: monthly income/expense/savings table and charts, category report, budget performance, CSV export (escaped, formula-injection safe).
- **Notifications**: in-app, deduplicated, mark read / mark all read.
- **Profile and settings**: name, picture URL, currency, time zone, date format, theme (light/dark/system), notification preferences, password reset email, delete account and all data.
- **UX**: onboarding card and empty states for new users, loading skeletons, toasts, confirmation dialogs, responsive tables, mobile navigation, dark mode, keyboard-accessible dialogs, labelled form fields.

## Screenshots

Add your own after deploying (placeholders):

| Dashboard | Transactions | Budgets |
|---|---|---|
| `docs/screenshots/dashboard.png` | `docs/screenshots/transactions.png` | `docs/screenshots/budgets.png` |

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS 3, shadcn-style UI primitives (Radix Dialog, class-variance-authority), React Router, TanStack Query, React Hook Form + Zod, Recharts, Lucide icons, date-fns, Axios, Sonner toasts |
| Backend | Node.js 20+, Express 4, TypeScript, Firebase Admin SDK, Zod, Helmet, CORS allowlist, express-rate-limit |
| Data | Cloud Firestore |
| Auth | Firebase Authentication (ID tokens verified by the backend) |
| Tests | Vitest, React Testing Library, Supertest |
| Hosting | Vercel (frontend), Render (backend), Firebase (auth + database) |

## Architecture

```
Browser (React) ──Firebase Auth SDK──▶ Firebase Authentication
   │  Authorization: Bearer <ID token>
   ▼
Express API (Render) ── verify token with Admin SDK ── uid ──▶ Services ──▶ Store ──▶ Firestore
```

1. The browser signs in with Firebase Auth and attaches the ID token to every API call.
2. `requireAuth` verifies the token with the Admin SDK and sets `req.user`. **The uid is taken only from the verified token**; request bodies, params and queries can never choose it.
3. Every Firestore path is rooted at `users/{uid}/…`, so an id guessed or tampered with by a client can only ever address that user's own data. Requests for another user's document return `404`, which does not even reveal that it exists (IDOR protection).
4. `firestore.rules` denies all direct client access; the Admin SDK bypasses rules.
5. Layers: `routes` (wiring + validation) → `controllers` (HTTP only) → `services` (business rules) → `Store` interface → `FirestoreStore` (production) or `MemoryStore` (tests).
6. All money is an integer number of paise. The browser converts typed text with string arithmetic (no floats) and the API rejects non-integers.
7. Dates are `YYYY-MM-DD` strings (no time zone ambiguity, trivially range-queryable).

### Account balance definition

`current balance = opening balance + Σ income − Σ expenses` recorded against that account. The balance
is **computed on read**, never stored, so it cannot drift out of sync. For credit cards a negative balance
means money owed. Savings-goal contributions are tracked separately and **do not** change account balances.
The dashboard's "Total balance" is the sum of all account balances (not affected by the date filter).

### Recurring transactions and scheduling (important limitation)

Generation is **idempotent**: each generated transaction has the id `rec_{scheduleId}_{date}` and is created with
Firestore `create()`, which fails if it already exists. Running the generator twice, concurrently, or after a crash can
never produce duplicates.

It is triggered in two ways:

1. **On login (default, no extra setup)**: after sign-in the app calls `POST /api/recurring/process`, which creates every occurrence due up to *today in the user's time zone*, including ones missed while the user was away. 
2. **Optional scheduler**: set `CRON_SECRET` on the backend, then call `POST /api/internal/recurring/run` with header `x-cron-secret: <secret>` from any scheduler (for example a free cron-job.org job, or GitHub Actions on a schedule) to process all users.

**Render free-plan limitation:** free web services sleep after ~15 minutes without traffic, have no built-in cron, and the
first request after sleeping can take 30-60 s. So without an external scheduler, recurring transactions are generated the next
time the user opens the app (nothing is lost, it just catches up). A paid always-on instance or an external pinger fixes this.

## Folder structure

```
finora/
├── backend/            Express API (src/config, controllers, middleware, routes, services, validators, utils, types) + tests/
├── frontend/           React app (src/components, pages, hooks, contexts, services, schemas, utils, types) + src/test/
├── firebase/           firestore.rules, firestore.indexes.json, firebase.json, README.md
├── render.yaml         Render blueprint for the backend
├── package.json        convenience scripts for the monorepo
└── README.md
```

## Quick start

Requirements: Node.js 20 or newer, a Firebase project (free Spark plan is enough), Git.

```powershell
# 1. install
cd finora
npm run install:all

# 2. configure (see "Firebase setup" for where the values come from)
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
code .        # fill in the two .env files

# 3. run (two terminals)
npm run dev:backend      # http://localhost:8080  (GET /health)
npm run dev:frontend     # http://localhost:5173
```

Other commands:

```powershell
npm run typecheck        # tsc for backend and frontend
npm test                 # backend + frontend tests
npm run build            # production builds (backend -> backend/dist, frontend -> frontend/dist)
```

## Firebase setup

1. Open <https://console.firebase.google.com> → **Add project** (Analytics optional).
2. **Build → Authentication → Get started → Sign-in method**: enable **Email/Password** and **Google** (choose a support email).
3. **Build → Firestore Database → Create database**: pick *Production mode* and a region near your users (for India: `asia-south1`).
4. **Project settings → General → Your apps → Web (`</>`)**: register an app and copy the config values into `frontend/.env` (`VITE_FIREBASE_*`). These are public identifiers, not secrets.
5. **Project settings → Service accounts → Generate new private key**. This downloads a JSON file: **a secret**. Keep it out of the repo (the `.gitignore` blocks it). Convert it for the backend:
   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\path\to\serviceAccount.json"))
   ```
   Paste the output as `FIREBASE_SERVICE_ACCOUNT_BASE64` in `backend/.env` (or use the three separate `FIREBASE_*` variables).
6. **Authentication → Settings → Authorized domains**: `localhost` is there by default; add your Vercel domain after deploying.
7. Deploy rules and indexes (see [firebase/README.md](firebase/README.md)):
   ```powershell
   npm install -g firebase-tools
   firebase login
   cd firebase; firebase use --add; firebase deploy --only firestore:rules,firestore:indexes
   ```

## Environment variable checklist

**backend/.env** (Render dashboard in production)

| Variable | Required | Notes |
|---|---|---|
| `PORT` | no | Render sets it automatically; default 8080 |
| `NODE_ENV` | yes (prod) | `production` |
| `CORS_ORIGINS` | yes | Exact origin(s), comma separated, no trailing slash, e.g. `https://finora.vercel.app` |
| `TRUST_PROXY` | yes on Render | `1` |
| `FIREBASE_SERVICE_ACCOUNT_BASE64` | yes (or the 3 below) | base64 of the service-account JSON |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | alternative | keep `\n` escapes in the key |
| `CRON_SECRET` | optional | 16+ chars; enables the scheduler endpoint |

**frontend/.env** (Vercel dashboard in production)

| Variable | Required | Notes |
|---|---|---|
| `VITE_API_URL` | yes | `http://localhost:8080` locally, your Render URL in production (no trailing slash) |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | yes | from the Firebase web app config |
| `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID` | optional | |

## GitHub

```powershell
cd finora
git init
git add .
git status            # confirm no .env or serviceAccount*.json is listed
git commit -m "Initial commit: Finora"
git branch -M main
# create an empty repo on github.com (no README), then:
git remote add origin https://github.com/<your-username>/finora.git
git push -u origin main
```

## Deploy the backend to Render

1. <https://render.com> → **New → Web Service** → connect your GitHub repo (or **New → Blueprint** to use `render.yaml`).
2. Settings: **Root Directory** `backend`, **Build Command** `npm ci --include=dev && npm run build`, **Start Command** `npm start`, **Health Check Path** `/health`.
3. **Environment**: add the backend variables above. Add `FIREBASE_SERVICE_ACCOUNT_BASE64` as a normal environment variable (Render encrypts them at rest); never commit it.
4. Deploy, then open `https://<your-service>.onrender.com/health`. It should return `{"status":"ok",…}`.
5. After deploying the frontend, set `CORS_ORIGINS` to the Vercel URL and redeploy/restart.

## Deploy the frontend to Vercel

1. <https://vercel.com> → **Add New → Project** → import the same GitHub repo.
2. **Root Directory** `frontend`; framework preset *Vite* (detected). Build `npm run build`, output `dist`. `vercel.json` already contains the SPA fallback so deep links like `/budgets` work on refresh.
3. Add the `VITE_*` environment variables (with `VITE_API_URL` = your Render URL) and deploy.
4. Add the Vercel domain to Firebase **Authentication → Settings → Authorized domains** (required for Google sign-in), and to `CORS_ORIGINS` on Render.

## API overview

All responses are `{ "data": …, "meta"?: … }`; errors are `{ "error": { "code", "message", "details"? } }`.

| Area | Endpoints |
|---|---|
| Health | `GET /health` |
| Auth/profile | `GET /api/auth/me`, `PUT /api/auth/profile`, `GET/PUT /api/settings`, `DELETE /api/auth/me` |
| Transactions | `GET/POST /api/transactions`, `GET/PUT/DELETE /api/transactions/:id` |
| Categories | `GET/POST /api/categories`, `PUT/DELETE /api/categories/:id` |
| Accounts | `GET/POST /api/accounts`, `PUT/DELETE /api/accounts/:id` |
| Budgets | `GET /api/budgets?month=YYYY-MM`, `POST`, `PUT/DELETE /api/budgets/:id` |
| Goals | `GET/POST /api/goals`, `PUT/DELETE /api/goals/:id`, `POST /api/goals/:id/contributions` |
| Recurring | `GET/POST /api/recurring`, `PUT/DELETE /api/recurring/:id`, `POST /api/recurring/:id/pause|resume`, `POST /api/recurring/process` |
| Notifications | `GET /api/notifications`, `POST /api/notifications/:id/read`, `POST /api/notifications/read-all`, `DELETE /api/notifications/:id` |
| Reports | `GET /api/reports/overview`, `/monthly`, `/categories`, `/export.csv` |
| Scheduler (optional) | `POST /api/internal/recurring/run` (header `x-cron-secret`) |

## Security considerations

- Firebase ID token verified on every protected request; uid derived only from the token.
- Per-user Firestore subtrees + deny-all client rules; ownership is structural, and cross-user access returns 404.
- Zod validation on all bodies, queries and params (unknown keys stripped, ids limited to a safe charset, amounts must be positive integers within bounds, control characters stripped from text).
- Helmet headers, CORS exact-match allowlist, 100 KB JSON body limit, rate limits (general, auth bootstrap, sensitive and destructive endpoints), `x-powered-by` disabled.
- Errors are centralised: unexpected errors return a generic 500 with no stack or internals; request logs contain method, path and status only (no tokens, bodies or amounts).
- CSV export is scoped to the caller and neutralises formulas (`= + - @`, tab, CR) and escapes quotes/commas/newlines.
- No secrets in the repo; `.gitignore` blocks `.env*` and service-account files; the frontend only holds public Firebase web config.
- Logout clears the TanStack Query cache so one user's data is never shown to the next.
- Profile pictures are an `https://` URL only; there are no file uploads, so no upload attack surface.
- Notes: React escapes all rendered text; the API stores text as typed (after control-character stripping).

## Common errors

| Symptom | Fix |
|---|---|
| `Invalid environment configuration` on backend start | A variable has a bad value; the message names it. Check `PORT`, `CORS_ORIGINS`, `CRON_SECRET` length. |
| `Firebase Admin credentials missing` | Set `FIREBASE_SERVICE_ACCOUNT_BASE64` or all three `FIREBASE_*` variables. |
| Browser shows a CORS error | Add the exact frontend origin (scheme + host, no trailing slash) to `CORS_ORIGINS` and restart the API. |
| `auth/unauthorized-domain` on Google sign-in | Add the domain in Firebase → Authentication → Settings → Authorized domains. |
| `auth/operation-not-allowed` | Enable the Email/Password and Google providers in Firebase. |
| "We could not reach the Finora server" after login | Render free instance is waking up (30-60 s) or `VITE_API_URL` is wrong. Retry. |
| `FAILED_PRECONDITION: The query requires an index` | Deploy `firebase/firestore.indexes.json` (or click the link in the error). |
| 401 on every call | Frontend and backend point at different Firebase projects. |
| `PERMISSION_DENIED` from Firestore in backend logs | Wrong/rotated service account or wrong project id. |
| Blank page after Vercel deploy | A `VITE_*` variable is missing; they are baked in at build time, so redeploy after changing them. |

## Known limitations

- **Transaction search** is a case-insensitive substring match done in the API on the date-filtered result (Firestore has no full-text search); lists are scanned up to 5,000 rows per request. Reports scan up to 10,000 and flag `truncated` when exceeded.
- **Account balances** are computed from all of an account's transactions (up to 20,000 scanned); there is no running-balance cache.
- **Profile image** is a pasted https link, not an upload.
- **Currency** is a display/default preference; amounts are not converted between currencies and totals add raw amounts across accounts.
- **Notifications** are de-duplicated forever per event (e.g. one "budget exceeded" per budget). They are produced when data changes, not by a background job.
- Token revocation is not checked on each request (standard `verifyIdToken`), so a revoked session can remain valid until its ID token expires (≤ 1 hour).
- `npm audit`/lockfiles: see below.

## Verification status

Honest account of what was run while building this project in a sandbox **without network access to the npm registry**:

| Check | Result |
|---|---|
| Backend pure logic + services + data isolation (calculations, CSV escaping, validators, money/date helpers, service tests incl. cross-user isolation, budget alerts, recurring idempotency) | **Executed: 61/61 pass**, using Node's built-in test runner with a small shim standing in for Vitest's `describe/it/expect` |
| Frontend money/date-format helpers and Zod form schemas | **Executed: 10/10 pass** (same shim) |
| Backend TypeScript type check | Run with TypeScript 6 against minimal type stubs for `express`, `cors`, `helmet`, `express-rate-limit`, `firebase-admin`, `supertest`. Only stub-related noise remained; no errors in services, validators, utils, types or tests. **Not** run against the real library types |
| Frontend: syntax parse and local import/export consistency of all 54 source files | **Executed: 0 problems** |
| Frontend `tsc`, `vite build`, React Testing Library tests | **Not run** (React/Vite types and packages could not be installed) |
| Backend `tsc` build, Supertest API tests (`tests/api.test.ts`) | **Not run** (Express/Supertest could not be installed) |
| Lockfiles (`package-lock.json`) | **Not included**: they can only be generated with registry access. `npm install` creates them; commit them afterwards |
| Real Firebase (Auth, Firestore, emulator) | **Never exercised.** No credentials were available, none were invented |

Expect that your first `npm run typecheck` / `npm test` / `npm run build` may surface small issues (a type mismatch against the real React/Express typings, a
version drift in a caret-ranged dependency). Run them first and fix anything they report before deploying.

## License

MIT. Add your own `LICENSE` file if you publish the repository.
