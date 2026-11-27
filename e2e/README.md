# End-to-end tests

Playwright tests that drive the real front end and API against a **disposable** database.
Never point them at a shared or production database: they create users and orders, and the
setup below drops and re-seeds the database.

## Run locally

1. A throwaway Postgres database, migrated and seeded (development data only):
   ```bash
   cd backend
   ENV_FILE=/path/to/.env.e2e npm run migrate
   ENV_FILE=/path/to/.env.e2e npm run seed:reset
   ```
   `.env.e2e` is a normal backend env file pointing at that database, with
   `API_PORT=3100`, `WEB_PORT=5179`, `EMAIL_DRIVER=console`, `STORAGE_DRIVER=local` and
   `AUTH_RATE_LIMIT=500` (the suites log in many times from one IP; never raise it in production).
2. Start the API and the front end:
   ```bash
   cd backend && ENV_FILE=/path/to/.env.e2e npm start
   cd frontend && API_PORT=3100 WEB_PORT=5179 npx vite
   ```
3. Run the tests:
   ```bash
   cd e2e
   npm ci
   npx playwright install chromium          # or set PW_CHANNEL=msedge / chrome to use an installed browser
   E2E_DATABASE_URL=postgres://user:pass@localhost:5432/bloomshop_e2e npm run test:e2e
   npm run test:e2e:report                  # open the HTML report
   ```

Environment: `E2E_BASE_URL` (default `http://localhost:$WEB_PORT`, WEB_PORT default 5179), `E2E_API_URL`
(default `http://localhost:$API_PORT/api`, API_PORT default 3100), `E2E_DATABASE_URL` (used to read queued emails), `PW_CHANNEL`.

## Suites

- `shopping-flow.spec.js` — register → shop → product → cart (merge, quantity, remove, undo) →
  checkout (date, slot, card message) → confirmation → admin marks paid → revenue updates →
  customer cancel rules → password reset ends the old session → CSRF rejection.
- `responsive.spec.js` — every route at 375 / 768 / 1280 px; fails on horizontal page overflow.
  Screenshots are attached to the HTML report.

CI runs both in the `e2e` job of `.github/workflows/ci.yml` and uploads the report when a test fails.
