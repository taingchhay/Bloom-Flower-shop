# BloomShop — launch checklist

Everything here needs the owner (accounts, money, decisions). Work top to bottom.
Technical details for each step are in [DEPLOYMENT.md](DEPLOYMENT.md).

## 1. Secrets that were exposed in git history (do first)

The old values are still in earlier commits, so changing the files was not enough — they must be replaced.

- [ ] **Neon database password** — Neon console → your project → *Roles* → the app's role → *Reset password*.
      https://console.neon.tech · docs: https://neon.tech/docs/manage/roles#reset-a-password
- [ ] **Aiven database password** (`avnadmin`) — Aiven console → the PostgreSQL service → *Users* → *Reset password*.
      https://console.aiven.io · docs: https://aiven.io/docs/products/postgresql/howto/manage-users
      (If you no longer use one of the two databases, delete that service instead.)
- [ ] **Google OAuth client secret** — Google Cloud console → *APIs & Services* → *Credentials* → your OAuth 2.0
      client → *Reset secret*. https://console.cloud.google.com/apis/credentials
      While you're there, set **Authorized JavaScript origins** to `http://localhost:3001` (local; use your `WEB_PORT`
      if you changed it) and `https://<your shop domain>` (live).
- [ ] **JWT secret** — use a new, long random value in production (never the local one):
      `node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"`
- [ ] Optional: remove the old secrets from git history (`git filter-repo` or BFG) and force-push. Only matters
      if the repository is or will be public; rotating (above) is what actually protects you.

## 2. Accounts and providers

- [ ] **Buy a domain** (e.g. `shop-domain.com`). Plan: shop on `shop-domain.com`, API on `api.shop-domain.com`.
      Free addresses like `*.vercel.app` / `*.onrender.com` cause login problems on iPhone — see DEPLOYMENT.md §3.
- [ ] **Hosting** for the API (Node) and the front end (static site), plus a PostgreSQL database
      (Neon/Aiven/your host's).
- [ ] **Email provider** (SMTP): e.g. Amazon SES, Mailgun, SendGrid, Brevo or Google Workspace. Verify your
      domain there and add the SPF/DKIM DNS records it gives you.
- [ ] **Image storage provider** (S3-compatible): e.g. Cloudflare R2, AWS S3, Backblaze B2 or DigitalOcean
      Spaces — a public-read bucket, ideally behind your own subdomain (e.g. `images.shop-domain.com`).
      (Or a host with a persistent disk and `STORAGE_DRIVER=local`.)

## 3. Production settings (API)

Set these on the API host (never commit them). Format examples in brackets.

- [ ] `NODE_ENV` — `production`
- [ ] `PORT` — usually set by the host (`API_PORT` is only for local development)
- [ ] `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD` — the production database (from your DB provider)
- [ ] `PG_SSL` — `true`; `PG_SSL_CA_PATH` only if your provider gives you a CA certificate file
- [ ] `JWT_USER_SECRET` — the new random value from step 1
- [ ] `JWT_EXPIRES_IN` — session length [`24h` or `7d`]
- [ ] `CORS_ORIGINS` — the shop's address [`https://shop-domain.com`]
- [ ] `COOKIE_SAMESITE` — `lax` (with the recommended domain setup)
- [ ] `TRUST_PROXY` — `1` on Render/Railway/Fly/Heroku [`2` behind Cloudflare + host proxy]
- [ ] `FRONTEND_URL` — used in email links [`https://shop-domain.com`]
- [ ] `GOOGLE_CLIENT_ID` — [`1234-abc.apps.googleusercontent.com`]
- [ ] `EMAIL_DRIVER` — `smtp`
- [ ] `EMAIL_FROM` — [`"BloomShop <orders@shop-domain.com>"`]
- [ ] `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` — from the email provider [`smtp.example.com`, `587`]
- [ ] `STORE_NOTIFY_EMAIL` — optional, gets a "new order" email [`owner@shop-domain.com`]
- [ ] `STORAGE_DRIVER` — `s3` (or `local` with a persistent disk)
- [ ] `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` — from the storage provider
- [ ] `S3_PUBLIC_BASE_URL` — public address of the bucket [`https://images.shop-domain.com`]
- [ ] `STORE_*` — the business settings decided in section 6 (name, currency, fee, tax, contact, schedule)

Front end (build settings on the static host):

- [ ] `VITE_API_URL` — [`https://api.shop-domain.com`]
- [ ] `VITE_GOOGLE_CLIENT_ID` — same client ID as above
- [ ] Security headers and the SPA fallback rule — DEPLOYMENT.md §4

## 4. Go live

- [ ] **Back up the production database** (Neon: create a branch; others: `pg_dump`).
- [ ] From `backend/`, with the production settings: `npm run migrate:check` → must say "All checks passed".
- [ ] `npm run migrate` → then `npm run migrate:status` shows nothing pending.
- [ ] **Deploy the API.** Health check path `/api/health` must return `{"status":"ok","db":"ok"}`; the log
      should say "Email outbox worker started".
- [ ] **Deploy the front end** (build `frontend/`, publish `dist/`).
- [ ] **Schedule the daily cleanup:** `npm run uploads:cleanup -- --older-than=24h` (host cron or scheduled job —
      DEPLOYMENT.md "Daily cleanup of abandoned uploads").
- [ ] Create your own admin account: register on the live site, then set `role = 'admin'` for that user in the
      database (do **not** run the seed on production).

## 5. Live smoke test

- [ ] Register a new customer on the live site.
- [ ] Place an order (delivery and pickup) — the "order received" email arrives (check spam too).
- [ ] As admin: the order shows "Awaiting verification"; mark it paid → "payment confirmed" email arrives;
      revenue appears on the dashboard; the dashboard's *Email delivery* panel shows no failures.
- [ ] Upload a product photo in the admin; it shows on the shop after a reload.
- [ ] Reload a deep link (e.g. `/shop/5`) — no 404.
- [ ] **Safari on iPhone:** log in, reload, still logged in; add to cart; check out.
- [ ] Forgot password → email → reset → old sessions are logged out.
- [ ] Cancel an unpaid test order as the customer; stock goes back.

## 6. Business decisions still open

- [ ] **Brand name** — "BloomShop" (site, emails) or "Flower Bliss" (README title)?
- [ ] **Tax rate and delivery fee** — currently 8% and $5.99 placeholders. What applies in Cambodia? Do prices
      include VAT? Free delivery above an amount?
- [ ] **Contact details** — email, phone and shop address shown on the site and in emails (also the pickup address).
- [ ] **Closed days** and **same-day cutoff time** (currently none and 14:00); delivery time slots.
- [ ] **Pickup in store** — offer it or not?
- [ ] **The "mixed" category** — keep it for peony-only bouquets, or add a "Peonies" category?
- [ ] **About, FAQ and Terms pages** — write the content (the pages are not built until there is real content).
- [ ] **Payment** — keep the manual QR with admin verification, or integrate ABA PayWay later?
- [ ] **Screenshots in `docs/screenshots/`** — keep (un-ignore and commit) or delete.

## 7. After launch

- [ ] **Error monitoring** (e.g. Sentry for the API and the front end) and an uptime check on `/api/health`.
- [ ] An alert when emails fail (the admin dashboard shows them; a daily look is the minimum).
- [ ] Regular database backups (most providers offer automatic daily backups — turn them on).
