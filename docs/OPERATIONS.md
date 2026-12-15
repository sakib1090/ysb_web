# Operations runbook

What to run, watch and do when something breaks. Targets: **RPO 1 hour** (at most one hour of data lost), **RTO 4 hours** (service back within four hours).

## Processes

| Process | Command | Where |
|---|---|---|
| Web + API | `npm start` (apps/web) | Vercel, or Docker/VPS behind Nginx/Caddy |
| Job worker | `npm run worker` (apps/web) | VPS/Docker: one instance next to the web process |
| Job runner (serverless) | Vercel Cron → `GET /api/v1/internal/jobs/run/` with `Authorization: Bearer $CRON_SECRET` | Vercel only, every minute (see below) |
| Migrations | `npm run db:status`, `npm run db:migrate -- --dry-run`, `npm run db:migrate` | From a trusted machine before each release |

Jobs cover email, push, scheduled account deletions, the daily retention sweep and the 15-minute safeguarding check. If no runner is active, emails and safeguarding alerts **stop**, so check the backlog after every deploy (Admin → Settings → Integrations shows the mode; `GET /api/v1/admin/system/` shows the queue).

Vercel cron (`apps/web/vercel.json`):

```json
{ "crons": [{ "path": "/api/v1/internal/jobs/run/", "schedule": "* * * * *" }] }
```

Vercel sends `Authorization: Bearer <CRON_SECRET>` automatically when `CRON_SECRET` is set in the project. Per-minute cron needs a Vercel Pro plan; on Hobby, crons run at most daily, which is too slow for safeguarding alerts. In that case run `npm run worker` somewhere, or call the endpoint every minute from an external scheduler with the same header.

## Release checklist

1. CI green (typecheck, unit, integration against the Atlas test cluster, build, dependency audit).
2. `npm run db:migrate -- --dry-run` against production; read the counts.
3. Deploy. Then `npm run db:migrate`.
4. Check `/api/v1/health/`, sign in as an admin (2FA), open Admin → Settings → Integrations.
5. After a CSP change: deploy with `CSP_MODE=report-only` for a week, watch the logs for `csp-violation`, then remove it.

## Backups and restore

**Atlas (recommended):** enable *Continuous Cloud Backup* (point-in-time restore) on an M10+ cluster. Keep 7 days of point-in-time history, daily snapshots for 30 days and monthly for 12 months.

**Self-hosted MongoDB:** run `scripts/backup.sh` hourly from cron on a different machine. It writes a compressed archive and keeps 14 days. Copy the archives to storage in a different region (for example an R2 bucket with object lock).

### Restore drill (quarterly, and after any major schema change)

1. Restore the latest snapshot to a **new** cluster or database (`ysb_restore_YYYYMMDD`). Never restore over production.
2. Point a staging deployment at it (`DATABASE_URL`, `APP_ENV=staging`).
3. Check: sign-in works, member counts match the last audit export, the newest audit entry is within the RPO.
4. Record the time taken (RTO) and any problems in `docs/CHANGES.md`, then delete the restored copy.

### Real incident

1. Put the site in maintenance (Vercel: promote a static maintenance deployment; VPS: Nginx maintenance page).
2. Restore to a new cluster at the last good time. Then switch `DATABASE_URL` and redeploy.
3. Write an audit note (Admin → Audit is append-only, so record the restore as a new entry via a migration script) and inform affected members if personal data was involved, as the data-protection policy requires.

## Monitoring

| Signal | Source | Alert when |
|---|---|---|
| Errors | Server logs (one JSON line per error) and Sentry when `SENTRY_DSN` is set | New error type, or more than 20 errors in 5 minutes |
| Uptime | External check on `/api/v1/health/` every minute | 2 failures in a row |
| Database | Atlas alerts: connections > 80%, replication lag, disk > 80% | As listed |
| Job backlog | `GET /api/v1/admin/system/` → `jobs.oldestDueAt` | Oldest due job older than 10 minutes |
| Safeguarding | Case overdue alert emails | Any |
| CSP | `csp-violation` log lines | Any, after the report-only week |

No personal data is attached to error reports: route, user id and message only.

## Secrets rotation

| Secret | How to rotate |
|---|---|
| `DATABASE_URL` password | Create a new Atlas user, deploy with it, delete the old user |
| `TOTP_ENCRYPTION_KEY` | Cannot be swapped in place: existing 2FA secrets would become unreadable. Reset admins' 2FA (Admin → Users → Roles → Reset two-factor), deploy the new key, and have them enrol again |
| `STORAGE_*` keys | Create a new R2 token, deploy, revoke the old one |
| `CRON_SECRET`, `RESEND_API_KEY`, `EXPO_ACCESS_TOKEN` | Replace and redeploy |
