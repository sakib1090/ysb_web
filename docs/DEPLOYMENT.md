# Setup, development and deployment

## 1. Create the database (MongoDB Atlas)

1. Create a project and a cluster in MongoDB Atlas (M0 is fine for development; M10+ for production backups and alerts).
2. **Database Access →** add a database user (password auth). For production use the restricted `ysbApp` role described in `docs/DATABASE.md`; for first-time setup a user with `readWrite` + `dbAdmin` on `ysb` is simplest.
3. **Network Access →** allow your development IP, and your hosting provider's egress IPs (or `0.0.0.0/0` only if your host has no fixed IPs — then rely on strong credentials).
4. **Connect → Drivers →** copy the `mongodb+srv://…` string and set the database name to `ysb`:
   `mongodb+srv://USERNAME:PASSWORD@CLUSTER.mongodb.net/ysb?retryWrites=true&w=majority`

Local alternative: a single-node replica set (`mongod --replSet rs0` then `rs.initiate()` in `mongosh`), connection string `mongodb://localhost:27017/ysb?replicaSet=rs0`.

## 2. Configure environment

```bash
cp .env.example apps/web/.env.local      # then edit DATABASE_URL, APP_URL, …
cp apps/mobile/.env.example apps/mobile/.env
```

Never commit `.env.local` / `.env` (both are git-ignored). In production set the same variables in your host's dashboard.

## 2b. File storage (Cloudflare R2)

1. Cloudflare dashboard → R2 → create a bucket (e.g. `ysb-files`). Keep it **private**.
2. R2 → Manage API tokens → create a token with *Object Read & Write* on that bucket only. Put its keys in `STORAGE_ACCESS_KEY_ID` / `STORAGE_SECRET_ACCESS_KEY`, and `https://<account-id>.r2.cloudflarestorage.com` in `STORAGE_ENDPOINT`.
3. Bucket → Settings → CORS policy, so browsers can upload directly:

```json
[{ "AllowedOrigins": ["https://your-ysb-domain"], "AllowedMethods": ["PUT", "GET"], "AllowedHeaders": ["content-type"], "MaxAgeSeconds": 3600 }]
```

4. Optional: connect a custom domain for public files (logos, avatars, event images) and set `STORAGE_PUBLIC_BASE_URL`. Private files (verification documents, pitch decks) are always served through 5-minute signed links.

AWS S3 works the same way with `STORAGE_ENDPOINT=https://s3.<region>.amazonaws.com` and `STORAGE_REGION=<region>`.

## 2c. Other production secrets

- `TOTP_ENCRYPTION_KEY`: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Required in production; see docs/OPERATIONS.md before ever changing it.
- `CRON_SECRET`: 32 random characters if you run jobs through Vercel Cron.
- `SENTRY_DSN` (optional), `SAFEGUARDING_EMAIL`, `RESEND_API_KEY` + `EMAIL_FROM`.

## 3. Install, create indexes, seed (development)

```bash
cd apps/web && npm install
npm run db:setup                 # collections, validators, indexes (idempotent)
npm run db:migrate               # apply data migrations (see docs/DATABASE.md → Migrations)
npm run db:seed                  # fictional demo data + 9 demo logins (password: SEED_DEMO_PASSWORD, default demo1234)
#   npm run db:seed -- --reset   # wipe and reseed (refused in production)
#   npm run db:drop-demo         # remove all isDemo records, keep real data
```

To use the demo-account buttons on the login page, set `DEMO_LOGIN_ENABLED=true` and `NEXT_PUBLIC_DEMO_MODE=true` (development/staging only).

## 4. Run

```bash
npm install                      # once, at the repository root (npm workspaces: apps/web, apps/admin, packages/*)
npm run dev                      # website + API     http://localhost:3000
npm run dev:admin                # Admin Panel + CMS http://localhost:3001   (copy .env.example to apps/admin/.env.local too)
cd apps/web
npm run build && npm start       # production build locally
npm run worker                   # background jobs (only needed with JOBS_MODE=queue; development runs jobs inline)

cd apps/mobile && npm install
npx expo start                   # EXPO_PUBLIC_API_URL must point at the web server (use your LAN IP on a phone)
```

Offline single-file demo (no server, fictional data, localStorage only): `cd apps/web && npm run build:single` → `single/dist/index.html`.

## 5. Tests

```bash
cd apps/web
npm run lint                     # TypeScript
npm test                         # unit tests (no database needed)
DATABASE_URL="mongodb+srv://…/ysb_test" npm run test:integration   # API + DB workflows; uses a throw-away database per run and drops it
cd ../mobile && npm run typecheck

# Browser end-to-end (needs a seeded DB and demo mode on)
cd apps/web && NEXT_PUBLIC_DEMO_MODE=true DEMO_LOGIN_ENABLED=true npm run build && NEXT_PUBLIC_DEMO_MODE=true DEMO_LOGIN_ENABLED=true npm start
pip install playwright && python3 -m playwright install chromium
python3 ../../tests/e2e/smoke.py && python3 ../../tests/e2e/flows.py
```

Integration tests need a replica set or Atlas cluster and a user allowed to create and drop databases named `ysb_test_*`.

## 6. Production deployment

There are two Next.js 16 servers: the website (`apps/web`) and the Admin Panel (`apps/admin`). They share the
database and server code, and are deployed as two projects on two hostnames.

**Domains**
- Website: `youthstartupbd.org` (and `www.` redirecting to it).
- Admin Panel: `admin.youthstartupbd.org`. Add a DNS record for the subdomain (CNAME to your host, e.g.
  `cname.vercel-dns.com`) and attach it to the Admin Panel project only.
- Set in **both** projects: `NEXT_PUBLIC_SITE_URL` and `WEB_URL` = the website origin,
  `NEXT_PUBLIC_ADMIN_URL` = the Admin Panel origin, the same `DATABASE_URL`, `TOTP_ENCRYPTION_KEY`,
  `CMS_PREVIEW_SECRET` and storage variables. Set `APP_URL` to each project's own origin.
- Optionally restrict the Admin Panel further (Vercel deployment protection, Cloudflare Access or an IP allow
  list). It already requires a staff role and two-factor.

**Vercel**
- Two projects from the same repository: root directory `apps/web` for the website and `apps/admin` for the
  Admin Panel. Vercel installs the npm workspace from the repository root. Build command `npm run build`.
- Background jobs: `apps/web/vercel.json` schedules `/api/v1/internal/jobs/run/` every minute (Pro plan; see docs/OPERATIONS.md for Hobby).
- Environment variables: everything in `.env.example` (`DATABASE_URL`, `APP_URL`, `NEXT_PUBLIC_SITE_URL`, `RESEND_API_KEY`, `EMAIL_FROM`; demo flags **false**).
- Add the Vercel egress to Atlas Network Access (or use Atlas' Vercel integration).
- Run `npm run db:setup` once against the production database from your machine (or a one-off job).

**Docker / VPS**
```dockerfile
FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages ./packages
COPY apps/web ./apps/web
COPY apps/admin ./apps/admin
RUN npm ci && npm run build -w apps/web && npm run build -w apps/admin
ENV NODE_ENV=production
# Website: CMD ["npm", "run", "start", "-w", "apps/web"]        (port 3000)
# Admin:   CMD ["npm", "run", "start", "-w", "apps/admin"]      (port 3001)
CMD ["npm", "run", "start", "-w", "apps/web"]
```
Run a second container from the same image with `CMD ["npm", "run", "worker"]` for background jobs.
Run the Admin Panel as another container from the same image with the admin command, on its own hostname.
Put Nginx (or Caddy) in front for TLS, forward `X-Forwarded-For` (used for rate limits), and keep cookies on HTTPS (`__Host-` cookie requires it).

**Checklist**
- [ ] `APP_ENV=production`, demo flags off, `SEED_DEMO_PASSWORD` unset (the build refuses `NEXT_PUBLIC_DEMO_MODE=true`).
- [ ] `TOTP_ENCRYPTION_KEY` and `CMS_PREVIEW_SECRET` set (same values in both projects); the first National Admin enrols two-factor on first sign-in to the Admin Panel.
- [ ] Admin subdomain DNS and TLS working; `NEXT_PUBLIC_ADMIN_URL` set in both projects (the website redirects `/admin` there).
- [ ] `npm run db:migrate` applied: migration `0004_cms` creates the CMS collections and the starting pages, menus, programmes and policies.
- [ ] Storage bucket private, CORS limited to the site origin.
- [ ] A job runner active (worker or cron) and `npm run db:migrate` applied.
- [ ] Uptime check and alerts configured (docs/OPERATIONS.md → Monitoring); first restore drill done.
- [ ] `APP_URL` matches the public origin (emails + CSRF origin check).
- [ ] Atlas backups enabled; alerts on connections/CPU.
- [ ] Restricted `ysbApp` database role (append-only audit log).
- [ ] Resend domain verified, `EMAIL_FROM` set.
- [ ] Create the first National Admin: register normally, then in `mongosh`: `db.users.updateOne({ email: "you@org" }, { $addToSet: { roles: "national_admin" } })`.

**Mobile release**: set `EXPO_PUBLIC_API_URL` to the production origin in EAS build profiles (`eas.json` → `env`) and build with `eas build`.
