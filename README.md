# 🌸 Flower Bliss – Flower Shop Website

A full-stack web application crafted for individuals who want to explore and purchase beautiful floral arrangements such as bouquets, potted plants, gift baskets, and seasonal flowers. Built with modern web technologies, this project offers an elegant shopping experience through a responsive and user-friendly interface.

## ▶️ Run it locally

**Prerequisites:** [Node.js](https://nodejs.org) 20 or newer (the LTS version is fine). PostgreSQL is
optional: by default the project starts its own private local database (no install needed). Windows,
macOS and Linux all work.

From the repo root, in a terminal:

```bash
npm run setup      # installs everything; creates backend/.env and frontend/.env if missing
npm run migrate    # creates the tables in the LOCAL database (first time, and after pulling new migrations)
npm run seed       # optional: sample flowers + test accounts (local database only)
npm run dev        # starts the local database, the API and the shop together
```

Then open **http://localhost:3001** (the API runs on http://localhost:3000). Stop everything
with **Ctrl+C** in that terminal.

- **Local admin login** (only exists after `npm run seed`, on your local database):
  `admin@example.com` / `bloomshop-dev-123`. Customers: `dara@example.com`, `sokha@example.com`, same password.
- **`.env` files:** `npm run setup` fills them with local-development values. Check `backend/.env`
  if you want Google sign-in (`GOOGLE_CLIENT_ID`) or your own Postgres (remove `LOCAL_DB=embedded` and
  set the `PG*` values). Never point a local `.env` at the production database.
- **"Port 3000/3001 is already in use":** another program (often an earlier `npm run dev`) is using it.
  `npm run dev` tells you which; on Windows run `netstat -ano | findstr :3001` and then
  `taskkill /PID <number> /F`, or close the other terminal. Or move BloomShop to other ports (below).
- **Other ports:** set `API_PORT` (the API) and `WEB_PORT` (the shop) in `backend/.env`, e.g.
  `API_PORT=4000` and `WEB_PORT=4001`, then run `npm run dev` and open http://localhost:4001.
  The shop's API address and the API's allowed origin (`CORS_ORIGINS`) and email links (`FRONTEND_URL`)
  follow automatically unless you set them yourself (`VITE_API_URL` in `frontend/.env`, the others in
  `backend/.env`). **Google sign-in** only works on origins you allowed: add `http://localhost:4001` to the
  OAuth client's *Authorized JavaScript origins* in the Google Cloud console
  (https://console.cloud.google.com/apis/credentials).
- **"Pending migrations"** when starting: run `npm run migrate` again.

Deploying to the internet is different — see [DEPLOYMENT.md](DEPLOYMENT.md) and [LAUNCH_CHECKLIST.md](LAUNCH_CHECKLIST.md).

## ⚙️ Tech Stack

**Frontend:** React.js, Tailwind CSS
**Backend:** Node.js, Express.js
**Database:** PostgreSQL (hosted on Neon)

## 💡 Features

* Browse a variety of floral products (bouquets, plants, seasonal arrangements)
* Modern, responsive UI built with Tailwind CSS
* Real-time product management with full-stack integration
* PostgreSQL-based scalable database structure
* Simple and smooth user experience for flower shopping

## 🛠️ Setup Instructions

Requirements: Node.js 20+ and PostgreSQL 14+ (a local database for development).

### 1. Install

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2. Environment files

```bash
cp backend/.env.example backend/.env      # database, JWT secret, cookies/CORS, email, storage, store settings
cp frontend/.env.example frontend/.env    # VITE_API_URL, VITE_GOOGLE_CLIENT_ID
```

For local development the defaults work with `EMAIL_DRIVER=console` (emails are printed in the
API terminal) and `STORAGE_DRIVER=local` (uploads go to `backend/uploads/`). Set `PG_SSL=false`
for a local database. Every variable is explained in [DEPLOYMENT.md](DEPLOYMENT.md).

Store settings (currency, delivery fee, tax rate, delivery slots, contact details) live in
`backend/config/store.js` and are overridden with the `STORE_*` variables.

### 3. Database

```bash
cd backend
npm run migrate:check    # read-only pre-flight check
npm run migrate          # apply migrations (safe on an existing database)
npm run seed             # development only: sample catalog + @example.com accounts
```

`npm run seed:reset` drops everything first (refused in production). Never seed a shared or
production database.

### 4. Run

```bash
cd backend && npm run dev      # API on http://localhost:3000 (API_PORT)
cd frontend && npm run dev     # shop on http://localhost:3001 (WEB_PORT)
```

Sign-in uses an httpOnly session cookie set by the API, so open the shop on `localhost`
(not `127.0.0.1` mixed with `localhost`) to keep the cookie on the same site.

### 5. Scripts

| Where | Script | What it does |
|---|---|---|
| backend | `npm run dev` / `npm start` | API with auto-reload / production start |
| backend | `npm run migrate:check` | Pre-flight check before migrating (changes nothing) |
| backend | `npm run migrate` / `migrate:undo` / `migrate:status` | Database migrations |
| backend | `npm run seed` / `seed:reset` | Development sample data |
| backend | `npm run images:migrate [-- --dry-run]` | Copy local uploads to the S3 bucket |
| backend | `npm run uploads:cleanup -- [--dry-run] [--older-than=24h]` | Delete photos uploaded but never saved on a product (run daily) |
| backend | `npm run lint` / `npm test` | ESLint / unit tests (+ API tests with `TEST_ENV_FILE`) |
| frontend | `npm run dev` / `npm run build` | Dev server / production build in `dist/` |
| frontend | `npm run lint` / `npm test` | ESLint / Vitest + Testing Library |
| e2e | `npm run test:e2e` | Playwright end-to-end + responsive tests (see [e2e/README.md](e2e/README.md)) |

### 6. Tests

```bash
cd backend && npm test                              # unit tests
TEST_ENV_FILE=/path/to/.env.test npm test           # + API integration tests on a throwaway DB
                                                    #   (its name must contain "test"; the schema is dropped)
cd frontend && npm test
cd e2e && npm run test:e2e                          # API + front end running on a throwaway seeded DB
```

GitHub Actions (`.github/workflows/ci.yml`) runs lint, migrations, both test suites, the
build and the Playwright end-to-end suite on every push and pull request.

### 7. Deploying

See [DEPLOYMENT.md](DEPLOYMENT.md): order of steps, environment variables, cookie and CORS
settings, security headers, email and image storage.
