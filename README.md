# Finora – Personal Finance Manager

Track your income, expenses, budgets and savings goals in one clean dashboard. Finora is a full-stack web app with Firebase sign-in and a secure REST API.

**Live demo:** https://finora-by-dhiraj-one.vercel.app/
*(The API runs on a free Render instance, so the first request after a quiet period can take about 50 seconds.)*

## Features

- **Sign-in:** email and password, Google, and password reset
- **Dashboard:** balance, income, expenses, savings rate, charts and recent activity, with date filters (week, month, last 3 months, year, custom)
- **Transactions:** add, edit, delete, search, filter, sort and paginate
- **Accounts:** cash, bank, savings and credit card, with balances calculated from your transactions
- **Budgets:** monthly and per-category limits, with alerts at 80% and when you go over
- **Savings goals:** targets, contributions, progress and milestone notifications
- **Recurring transactions:** daily, weekly, monthly or yearly, never created twice
- **Reports:** monthly and category reports, budget performance, and CSV export
- **Settings:** currency, time zone, date format, light/dark theme, notification preferences, and account deletion

<!--
Add your screenshots to docs/screenshots, then delete this line and the closing line below.

## Screenshots

![Dashboard](Docs/screenshots/Dashboard.png)
![DashboardSlide](Docs/screenshots/DashboardSlide.png)
![Transactions](Docs/screenshots/Transactions.png)
![Accounts](Docs/screenshots/Accounts.png)
![Categories](Docs/screenshots/Categories.png)
![Budgets](Docs/screenshots/Budgets.png)
![Savingsgoals](Docs/screenshots/Savingsgoals.png)
![Budgets](Docs/screenshots/Recurring.png)
![Reports](Docs/screenshots/Reports.png)
![Notifications](Docs/screenshots/Notifications.png)

-->

## Tech stack

| Part | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod, Recharts |
| Backend | Node.js, Express, TypeScript, Zod, Helmet, rate limiting |
| Database and auth | Cloud Firestore and Firebase Authentication |
| Testing | Vitest, React Testing Library, Supertest |
| Hosting | Vercel (frontend), Render (backend) |

## How it works

```
Browser (React) ── sign in ──▶ Firebase Authentication
      │
      │  Authorization: Bearer <ID token>
      ▼
Express API (Render) ── verifies the token ──▶ Firestore
```

- The app signs users in with Firebase and sends the ID token with every API request.
- The API verifies the token on every request and takes the user id **only** from the token, never from the request.
- All data lives under `users/{uid}/...`, so one user can never reach another user's data.
- Firestore rules deny all direct browser access. Only the backend reads and writes data.
- Money is stored as whole numbers of paise, so there are no floating-point errors. Amounts show with Indian formatting, such as ₹1,25,000.00.
- Recurring transactions use fixed ids, so running the generator twice cannot create duplicates.
- An account's balance is its opening balance plus income minus expenses. It is calculated when you view it, so it can't drift.

## Run it locally

You need Node.js 20 or newer and a Firebase project.

```bash
git clone https://github.com/dhirajkumbhre/finora.git
cd finora
npm run install:all
```

Copy the example env files and fill them in:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

- `frontend/.env`: your Firebase web app config (`VITE_FIREBASE_*`) and `VITE_API_URL=http://localhost:8080`
- `backend/.env`: your Firebase service-account key as base64 in `FIREBASE_SERVICE_ACCOUNT_BASE64`

Then run the API and the app in two terminals:

```bash
npm run dev:backend    # http://localhost:8080/health
npm run dev:frontend   # http://localhost:5173
```

Never commit `.env` files or service-account keys. The `.gitignore` already blocks them.

### Firebase setup

1. Create a project at the [Firebase console](https://console.firebase.google.com).
2. Enable **Email/Password** and **Google** under Authentication.
3. Create a Firestore database in production mode.
4. Register a web app and copy its config into `frontend/.env`.
5. Generate a service-account key under Project settings, then encode it as base64 and put it in `backend/.env`.
6. Deploy the rules and indexes:

```bash
cd firebase
firebase use --add
firebase deploy --only firestore:rules,firestore:indexes
```

## Deployment

- **Backend (Render):** root directory `backend`, build `npm ci --include=dev && npm run build`, start `npm start`, health check `/health`. Environment variables: `NODE_ENV=production`, `TRUST_PROXY=1`, `CORS_ORIGINS` (your Vercel URL), `FIREBASE_SERVICE_ACCOUNT_BASE64`.
- **Frontend (Vercel):** root directory `frontend`. Add the `VITE_*` variables, with `VITE_API_URL` set to your Render URL.
- **Firebase:** add your Vercel domain under Authentication → Settings → Authorized domains.

## Testing

```bash
npm run typecheck
npm test
npm run build
```

There are 80 backend tests and 24 frontend tests. They cover financial calculations, request validation, authentication, user data isolation, budget alerts, recurring transactions, CSV export safety, and key UI components.

## Security

- Firebase ID token verified on every protected request
- Per-user data isolation, with a 404 for anything that isn't yours
- Zod validation on all inputs
- Helmet headers, a CORS allowlist and rate limiting
- CSV export that blocks spreadsheet formula injection
- No secrets in the repository

## Known limitations

- Search runs in the API over the date-filtered results (up to 5,000 rows), because Firestore has no full-text search.
- Currency is a display setting. Amounts are not converted between currencies.
- Recurring transactions are generated when you log in. For scheduled runs, set `CRON_SECRET` and call `POST /api/internal/recurring/run` from an external scheduler.
- The profile picture is an image link, not an upload.

## Author

Built by [dhirajkumbhre](https://github.com/dhirajkumbhre).

## License

MIT
