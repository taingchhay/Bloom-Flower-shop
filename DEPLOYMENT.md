# Deploying BloomShop

The app is two parts: the **API** (`backend/`, Node + Express + PostgreSQL) and the
**front end** (`frontend/`, a static Vite build). Deploy them in this order.

## 1. Order of steps

1. **Rotate secrets** that were ever committed (see `AGENT_REPORT.md`): database
   passwords (Neon, Aiven), `JWT_USER_SECRET`, the Google OAuth client secret.
2. **Set environment variables** on the API host and the front-end build (tables below).
3. **Back up the database** (Neon: create a branch; other hosts: `pg_dump`).
4. **Pre-flight check** (read-only, changes nothing):
   ```bash
   cd backend && npm ci && npm run migrate:check
   ```
   It must end with "All checks passed". If it reports a problem, stop and fix it first.
5. **Migrate**:
   ```bash
   npm run migrate          # then: npm run migrate:status
   ```
6. **Deploy the API.** Start command `npm start` (Node 20 or newer). Health check path:
   `GET /api/health` → `200 {"status":"ok","db":"ok"}` (503 if the database is unreachable).
7. **Deploy the front end.** Build `cd frontend && npm ci && npm run build`, publish `frontend/dist/`.
   Configure the host to serve `index.html` for unknown paths (SPA fallback), so links such as
   `/reset-password?token=…` and `/orders/12` work on refresh. Add the security headers below.
8. **Smoke test:** open the shop, log in, place a test order (pickup), check the
   "order received" email arrives, mark it paid in `/admin/orders`, then cancel it.

Never run `npm run seed`, `npm run seed:reset` or `node createDb.js` against production.
For a new, empty database, `npm run catalog:import` adds the 24 catalog products only (no test
accounts), and does nothing once products exist.

### Free setup: Render (API) + Vercel (front end) + Neon, no custom domain

- **API:** `render.yaml` is a Render Blueprint (free plan, Singapore). In Render, choose *New → Blueprint*
  and pick this repository. The build runs `npm run migrate` and `npm run catalog:import`, and Render
  generates `JWT_USER_SECRET` itself. Type the values marked `sync: false` into the dashboard:
  - `PGHOST`, `PGUSER`, `PGPASSWORD`: Neon's connection details for the `bloomshop` database, using
    the host *without* `-pooler`;
  - `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`: from Brevo;
  - `CORS_ORIGINS`, `FRONTEND_URL`: the Vercel address.

  The free plan sleeps after 15 idle minutes, so the first request after that takes about 50 seconds.
- **Front end:** in Vercel, import the repository with *Root Directory* `frontend` and set
  `VITE_API_URL` to `/`. `frontend/vercel.json` forwards `/api/*` and `/uploads/*` to
  `https://bloomshop-api.onrender.com`, so the browser only talks to the Vercel address and
  the login cookie is first-party (`COOKIE_SAMESITE=lax` works without a domain). If Render gives the
  service a different address, update the two rewrites in `frontend/vercel.json`.
- **Admin account:** register on the live shop, then in Neon's SQL Editor run
  `UPDATE users SET role = 'admin' WHERE email = 'you@example.com';`.
- Uploads use Render's disk, which is wiped on each deploy. Switch to `STORAGE_DRIVER=s3` (section 5)
  when you want them kept.

## 2. Environment variables

### API (`backend/.env` or the host's settings)

| Variable | Required | Purpose |
|---|---|---|
| `NODE_ENV` | yes | `production` (enables secure cookies, strict CORS, no auto-sync) |
| `PORT` | host | Port to listen on (most hosts set this) |
| `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD` | yes | PostgreSQL connection |
| `PG_SSL` | | `true` (default) for hosted Postgres; `false` only for a local DB |
| `PG_SSL_CA_PATH` | | Provider CA certificate (default `backend/ca.pem`) |
| `PG_POOL_MAX` | | Connection pool size (default 5) |
| `JWT_USER_SECRET` | yes | Long random string that signs sessions. Changing it logs everyone out |
| `JWT_EXPIRES_IN` | | Session length, e.g. `24h`, `7d` (also the cookie's max age) |
| `CSRF_SECRET` | | Signs CSRF tokens (default: derived from `JWT_USER_SECRET`) |
| `CORS_ORIGINS` | yes | Comma-separated front-end origins, e.g. `https://shop.example.com` |
| `COOKIE_SAMESITE` | | `lax` (default) or `none` — see section 3 |
| `COOKIE_DOMAIN` | | e.g. `.example.com` to share the session across subdomains |
| `TRUST_PROXY` | yes on most hosts | Proxy hops in front of the API: Render / Railway / Fly.io / Heroku `1`; behind Cloudflare and a host proxy `2`. Needed so rate limits see real visitor IPs |
| `AUTH_RATE_LIMIT` | | Attempts per IP per 15 min on login, register, Google, password reset (default 20) |
| `BCRYPT_SALT_ROUNDS` | | Default 12 |
| `GOOGLE_CLIENT_ID` | for Google sign-in | OAuth web client ID |
| `FRONTEND_URL` | yes | Public front-end URL, used in email links (`https://shop.example.com`) |
| `EMAIL_DRIVER` | yes | `smtp` in production (`console` only prints to the log) |
| `EMAIL_WORKER_ENABLED` | | `true` (default): the API process delivers queued emails. Set `false` on extra instances only if you run the worker elsewhere — several instances can safely run it together |
| `EMAIL_WORKER_INTERVAL_MS` | | How often the worker checks the outbox (default 15000) |
| `EMAIL_FROM` | for smtp | Sender, e.g. `"BloomShop <orders@example.com>"` (must be allowed by your provider) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | for smtp | Your email provider's SMTP settings (port 587 STARTTLS or 465 TLS) |
| `STORE_NOTIFY_EMAIL` | | Gets a "new order" email for every order |
| `STORE_LOGO_URL` | | Optional https logo for emails |
| `STORAGE_DRIVER` | yes | `s3` in production on hosts with temporary disks; `local` keeps files in `backend/uploads/` |
| `PUBLIC_API_URL` | for local storage | Public API URL used to build `/uploads/…` image links |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BASE_URL`, `S3_KEY_PREFIX`, `S3_FORCE_PATH_STYLE` | for s3 | Bucket settings. `S3_PUBLIC_BASE_URL` is the public URL images are served from (bucket URL or CDN) |
| `STORE_NAME`, `STORE_CURRENCY`, `STORE_LOCALE`, `STORE_TIMEZONE` | | Branding and formatting (defaults: BloomShop, USD, en-US, Asia/Phnom_Penh) |
| `STORE_SHIPPING_FEE`, `STORE_FREE_SHIPPING_THRESHOLD`, `STORE_TAX_RATE` | owner decision | Money settings (defaults 5.99, none, 0.08) |
| `STORE_CONTACT_EMAIL`, `STORE_PHONE`, `STORE_ADDRESS` | | Shown in the footer, contact page and emails; empty = hidden |
| `STORE_PICKUP_ENABLED`, `STORE_SAME_DAY_CUTOFF`, `STORE_CLOSED_DAYS`, `STORE_DELIVERY_SLOTS`, `STORE_MAX_ADVANCE_DAYS` | owner decision | Delivery schedule |

The `ADMIN_PG*` / `TARGET_DB_NAME` variables are only for `createDb.js` (development).

### Front end (build-time, `frontend/.env`)

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Public API URL, e.g. `https://api.example.com` (no trailing slash) |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth web client ID; leave empty to hide Google sign-in |

## 3. Cookies, CORS and domains

The session is an **httpOnly cookie** set by the API; the front end never sees the token.
State-changing requests carry a CSRF token (`X-CSRF-Token`), fetched from `GET /api/auth/csrf`.

**Recommended setup — same site.** Put the front end on your shop domain and the API on a
subdomain of it:

| | Address | Setting |
|---|---|---|
| Front end | `https://shop-domain.com` (or `https://www.shop-domain.com`) | `VITE_API_URL=https://api.shop-domain.com` |
| API | `https://api.shop-domain.com` | `COOKIE_SAMESITE=lax`, `CORS_ORIGINS=https://shop-domain.com` |

- `COOKIE_DOMAIN` can stay empty (the cookie belongs to the API host, which is what's needed).
- Browsers treat both as the same site, so the login cookie is first-party and works everywhere,
  including Safari with tracking prevention.
- On most hosts this only means adding a custom domain to each service and two DNS records.

> **Warning — free platform addresses are separate sites.** `bloomshop.vercel.app` and
> `bloomshop-api.onrender.com` (likewise `*.netlify.app`, `*.up.railway.app`, `*.fly.dev`,
> `*.herokuapp.com`) are on the Public Suffix List, so *two subdomains of the same platform also
> count as different sites*. With those addresses you would need `COOKIE_SAMESITE=none`, which
> some browsers block. Use your own domain for both before launch.

**Separate sites** (only if a custom domain is impossible, e.g. `bloomshop.vercel.app` + `bloomshop-api.onrender.com`):

- `COOKIE_SAMESITE=none` (the API then always sets `Secure`, so both must use HTTPS)
- `CORS_ORIGINS=https://bloomshop.vercel.app`
- Browsers treat this as a **third-party cookie**: Safari and some privacy settings block it,
  so users may be unable to stay logged in. Prefer putting both on one domain (custom domains
  on both hosts, or a reverse-proxy rewrite of `/api/*` to the API).
- The API logs a startup warning when `COOKIE_SAMESITE=none` in production.

CORS always uses an explicit allow-list with credentials; `*` is never used.

## 4. Security headers

The API sets its own strict headers through helmet (CSP `default-src 'none'`, no framing).

Set these on the **front-end** static host. Replace `https://api.example.com` with your API
origin and `https://images.example.com` with `S3_PUBLIC_BASE_URL`'s origin (omit it if you use
local storage — uploaded images then come from the API origin). Fonts are self-hosted, so no
Google Fonts entries are needed.

```
Content-Security-Policy: default-src 'self'; script-src 'self' https://accounts.google.com/gsi/client; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; img-src 'self' data: blob: https://api.example.com https://images.example.com; font-src 'self'; connect-src 'self' https://api.example.com https://accounts.google.com/gsi/; frame-src https://accounts.google.com/gsi/; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
Cross-Origin-Opener-Policy: same-origin-allow-popups
```

Notes:
- `'unsafe-inline'` in `style-src` is needed for React `style` attributes and the Google
  Sign-In button; scripts stay strict (no inline scripts).
- `Cross-Origin-Opener-Policy: same-origin-allow-popups` lets the Google sign-in popup report back.
- If you don't use Google sign-in, remove every `accounts.google.com` entry.

`img-src` must include the API origin (uploaded photos under `/uploads/` are served by the API
with `Cross-Origin-Resource-Policy: cross-origin`), the bucket/CDN origin if you use S3 storage,
and `data:`/`blob:` for inline icons and image previews.

### Reloads and deep links (SPA fallback)

The shop is a single-page app: the server must answer **every** app path (`/shop/5`,
`/orders/12`, `/admin/orders`, `/reset-password?token=…`) with `index.html`, or reloading such a
page shows the host's 404. Already included in the repo:

- **Netlify / Cloudflare Pages** — `frontend/public/_redirects` (`/*  /index.html  200`), copied into `dist/` by the build.
- **Vercel** — `frontend/vercel.json` (rewrite everything to `/index.html`). Set the project root to `frontend/`.
- **Render static site** — add a *Rewrite* rule in the dashboard: source `/*`, destination `/index.html`.
- **nginx** — `location / { try_files $uri /index.html; }`.
- **Local check** — `npm run build --prefix frontend`, then `npx vite preview` in `frontend/` (fallback built in).

Header examples:

- **Netlify** — `frontend/public/_headers`:
  ```
  /*
    Content-Security-Policy: …
    Strict-Transport-Security: max-age=31536000; includeSubDomains
  ```
  plus `frontend/public/_redirects` with `/*  /index.html  200` for the SPA fallback.
- **Vercel** — `vercel.json` with `"headers"` for `"/(.*)"` and a rewrite of `"/(.*)"` to `"/index.html"`.
- **nginx** — `add_header Content-Security-Policy "…" always;` and `try_files $uri /index.html;`.

## 5. Images

- The 24 catalog photos ship with the front end (`frontend/public/images/flowers/`).
- Admin uploads are checked by content, re-encoded to WebP (max 1600px, metadata removed)
  and stored by the configured driver. Use `STORAGE_DRIVER=s3` on hosts that wipe the disk on
  redeploy (Render, Railway, Fly.io without a volume, Heroku, containers).
- Moving existing local uploads to a bucket, after setting the `S3_*` variables:
  ```bash
  STORAGE_DRIVER=s3 npm run images:migrate -- --dry-run   # review
  STORAGE_DRIVER=s3 npm run images:migrate                # copy + update URLs
  ```
  Local files are left in place; delete `backend/uploads/*` once the site looks right.
- Make the bucket (or a CDN in front of it) publicly readable for `GET`, and add its origin to
  the front end's CSP `img-src`.

### Daily cleanup of abandoned uploads

Photos uploaded in the admin form but never saved on a product are tracked as "pending".
Remove the old ones once a day (files used by any product or past order are never deleted):

```bash
cd backend
npm run uploads:cleanup -- --dry-run            # see what would be removed
npm run uploads:cleanup -- --older-than=24h     # remove (minimum 1h, default 24h)
```

Schedule it with the same environment variables as the API:

- **Linux host (cron)** — `crontab -e`:
  ```
  15 3 * * * cd /srv/bloomshop/backend && /usr/bin/npm run uploads:cleanup -- --older-than=24h >> /var/log/bloomshop-cleanup.log 2>&1
  ```
- **Render** — add a *Cron Job* service from the same repo: root directory `backend`, command
  `npm run uploads:cleanup -- --older-than=24h`, schedule `15 3 * * *`, same env vars as the API.
- **Railway / Fly.io / Heroku** — a scheduled job (Railway cron service, `fly machine run --schedule daily`,
  Heroku Scheduler) running the same command.

## 6. Email

`EMAIL_DRIVER=smtp` with any SMTP provider (e.g. Amazon SES, Mailgun, SendGrid, Brevo,
Google Workspace). Set up SPF/DKIM for the `EMAIL_FROM` domain so emails don't land in spam.

Emails go through a database outbox (`email_outbox`): they are queued in the same transaction
as the order change, and a worker inside the API process delivers them, retrying after 1m, 5m,
30m and 2h. When the fifth attempt fails, the email is marked failed and shown in the admin
dashboard's **Email delivery** panel with a Retry button. If the provider is down, orders still
go through and the emails are sent once it recovers. Several API instances can run the worker
at the same time without sending duplicates.
