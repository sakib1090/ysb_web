# Separate Admin Panel and website CMS (15 Dec 2026)

The admin tools moved out of the website into their own app on their own subdomain, and every part of the public
website became editable there. Built on the MongoDB code from Phase 1; nothing was rebuilt from scratch, no API
contract was removed, and the website looks the same with its starting content. Guide: docs/CMS.md.

**Gate: still open.** This environment can't reach a MongoDB server (Atlas, Docker Hub and the MongoDB download
site are all blocked here, and the linked computer was offline), so nothing that needs a database has run yet:
the Phase 1 integration suite, the new CMS integration suite, and clicking through the Admin Panel after
sign-in. Run them on your Atlas test cluster before going live (commands below).

## Test results

| Check | Result |
|---|---|
| Typecheck: website, Admin Panel | ✅ clean / clean |
| Unit tests | ✅ 66 / 66 (adds Markdown safety, section cleaning, starting content passes its own publish rules, workflow transitions, preview-link signing and expiry, staff permissions, CMS API routing and auth gate) |
| Production builds | ✅ website, ✅ Admin Panel (73 routes and endpoints), ✅ offline single-file demo |
| Offline demo smoke (19 routes) | ✅ 0 errors |
| Website served with the database down | ✅ 12 public pages return 200 from the starting content, no hydration errors (one found and fixed), `/admin/*` redirects 308 to the Admin Panel |
| Admin Panel without a session | ✅ pages redirect to sign-in, CMS API answers 401, unknown paths 404, `noindex` + `X-Frame-Options` + CSP headers set; sign-in with the database down shows "We couldn't reach the database" (503) |
| CMS + Admin Panel integration suite (13 tests, `apps/web/tests/integration/cms.test.ts`) | ⚠️ written, not run: no database here |
| Signed-in Admin Panel screens (editor, media, menus, settings…) | ⚠️ built and typechecked, not clicked through: sign-in needs the database |

## What changed

| Area | Delivered |
|---|---|
| Structure | npm workspace: `apps/web`, `apps/admin`, `packages/core` (server code moved out of the website), `packages/ui` (design system), `packages/shared`. Mobile unchanged |
| Admin Panel (`apps/admin`) | Own login, sessions (`ysb_admin` cookie, client `admin`, 12 h), staff-only, two-factor before any data, menus filtered by permission, all former admin screens, plus the CMS. Old `/admin` links redirect |
| Staff roles | Website Admin, Content Manager, Editor, Reviewer, Media Manager (and National Admin). New permissions: `content.view/edit/review`, `media.upload/manage`, `settings.website` |
| Page builder | 34 section types from one registry; add, reorder, hide, duplicate, remove; English/বাংলা editing with a missing-translation count; SEO and sharing per page with a search preview; custom pages at `/p/…` |
| Workflow | Draft → review → approve → publish, return with a note, schedule (Bangladesh time), unpublish, archive, restore; "require approval" setting; version history with restore; 30-minute signed previews |
| Content | News and stories editor (Markdown, cover, SEO), review queue, media library (signed uploads, alt text required, replace everywhere, usage tracking), header/footer menus, announcement bar (optional member notification by background job), reusable blocks, versioned policies, programmes, FAQs, testimonials (consent required), partners, team, website settings (identity, contact, social, brand colour, typeface, search, maintenance mode) |
| Website | Every public page now renders from the CMS; header, footer, theme, announcement bar, maintenance mode, robots and sitemap follow the settings; falls back to the starting content if the database is down; new `/news/:slug`, `/p/:slug`, `/preview/:token`; policies from the database |
| Reliability | After a failed database connection the server fails fast for 10 seconds instead of making every request wait; cached content across both apps is invalidated through a version counter |
| Security | Server-side cleaning of every CMS field against the registry; raw HTML never rendered; images only from the media library; theme values validated before reaching CSS; video embeds limited to privacy-enhanced players (CSP `frame-src`); Admin Panel never indexed or framed; every action audited |

## Run the database tests

```bash
npm install
DATABASE_URL="mongodb+srv://…/ysb_test" npm run test:integration    # Phase 1 suite + CMS suite, throw-away database
npm run db:migrate                                                   # applies 0004_cms and 0005_articles_workflow
npm run dev & npm run dev:admin                                      # then sign in at http://localhost:3001 as webadmin@demo.ysb (after db:seed)
```

# Phase 1: audit and production readiness (8 Dec 2026)

Phase 1 of the approved plan ("YSB Ecosystem Platform — Audit & Implementation Plan") adds the production controls that were missing. No pages were redesigned. The visible changes are an admin two-factor screen, a security card and a delete-account option in Settings, a safeguarding-cases panel in Admin → Moderation, and purposeful motion (page fade, list stagger, scroll reveal, counting impact figures).

**Phase 1 gate: open.** Everything below that needs a database has been written and typechecked, but not run against MongoDB. This environment cannot reach Atlas or download MongoDB, and the linked computer was offline. Phase 2 starts after the integration and E2E suites pass on your Atlas test cluster.

## Test results (Phase 1)

| Check | Result |
|---|---|
| Web typecheck (`npx tsc --noEmit`) | ✅ clean |
| Unit tests (`npm test`) | ✅ 46 / 46 (adds TOTP against the RFC 6238 vectors, upload type sniffing, presigned URLs, CSP, JSON-LD escaping, admin-only permissions, environment guard) |
| Production build | ✅ succeeds (106 route files, 124 handlers, proxy for CSP) |
| Browser check of the built server, no DB | ✅ 0 CSP violations on /login, /, /founders, /admin; nonce on all 17 scripts |
| Offline single-file demo + 47-route smoke | ✅ 0 failures |
| Visual check of the 2FA setup flow | ✅ screenshots reviewed (password → QR → recovery codes) |
| Mobile typecheck and web export | ✅ clean / bundles |
| Dependency audit (`npm audit --audit-level=high --omit=dev`) | ✅ web: 0 vulnerabilities; mobile: critical `cross-spawn` fixed, 3 moderate remain in Expo's build tooling (fix needs an Expo downgrade) |
| Integration tests against MongoDB (27, of which 6 new) | ⚠️ not run: no database reachable here |
| Browser E2E with the 2FA step (`tests/e2e/mfa.py`) | ⚠️ not run: needs a seeded server |

## What was added

| Area | Delivered |
|---|---|
| Admin two-factor | TOTP with QR enrolment (password required), 10 single-use recovery codes, replay-proof codes, secrets encrypted with `TOTP_ENCRYPTION_KEY`, 12-hour step-up enforced in the API for every admin-only permission, admin reset after a lost phone, a Settings card for members |
| File uploads | R2/S3 private bucket, 5-minute signed PUT/GET, per-purpose type and size limits, magic-byte check after upload, safe names; API only (attaching files to profiles, pitch decks and verification is Phase 2/4 UI) |
| Email | All auth emails now go through the job queue with retries; message text removed after sending |
| Push | Expo push tokens, generic lock-screen text, dead-token cleanup; mobile toggle registers the phone; tapping opens the right screen |
| Account deletion | Web and mobile, password + "DELETE", 30-day grace period, cancel any time, then anonymisation and file removal |
| Retention | Daily sweep: abandoned uploads, expired verification documents, old read notifications |
| Safeguarding | Cases with a 24-hour target, assignment, notes, status, overdue alerts by email and in-app, never containing details |
| Jobs | MongoDB queue with retries and backoff, `npm run worker` or Vercel Cron endpoint, recurring jobs |
| Migrations | `db:migrate` (with `--dry-run`) and `db:status`; three Phase 1 migrations |
| CSP & headers | Nonce CSP with `strict-dynamic`, report endpoint, report-only switch, COOP; fixed a script-injection risk in JSON-LD |
| Monitoring | JSON error logs, optional Sentry without an SDK, client error-boundary reports, Admin → System status |
| Production guard | Demo login and seeding refused when `APP_ENV=production`; production builds refuse demo mode; the "Demo figures" badge on live impact counts replaced |
| Backups | Runbook with RPO 1 h / RTO 4 h, restore drill, `scripts/backup.sh` for self-hosting |
| CI | GitHub Actions (typecheck, unit, integration when `TEST_DATABASE_URL` is set, build, audit) and Dependabot |
| i18n foundation | Catalogue moved to `packages/shared` for web and mobile, English fallback, placeholders, Intl number/money/date helpers; dashboard navigation, role names and page titles in Bangla |
| Motion & accessibility | Motion tokens and components; every `Field` now links its label, hint and error to the control |
| Fixes found during the audit | Suspended mentors were listed by the paginated mentor API; JSON-LD escaping; the seed script could be forced to seed production |

## Files

New: `src/proxy.ts`, `src/instrumentation.ts`, `lib/env.ts`, `lib/csp.ts`, `lib/json-ld.ts`, `lib/monitoring.ts`, `lib/auth/totp.ts`, `lib/jobs/{queue,handlers}.ts`, `lib/files/{policy,storage}.ts`, `lib/db/migrations.ts`, `lib/services/{mfa,files,push,account,retention,safeguarding}.ts`, 13 route files (`auth/2fa/*`, `files/*`, `me/{account-deletion,push-tokens,files}`, `admin/{safeguarding,system,users/[id]/2fa}`, `internal/jobs/run`, `csp-report`, `client-errors`), `components/dash/{mfa,account}.tsx`, `components/ui/motion.tsx`, three `template.tsx`, `scripts/{worker.ts,backup.sh}`, `vercel.json`, 4 unit test files, `packages/shared/src/i18n.ts`, mobile `lib/push.ts` and `app/delete-account.tsx`, `tests/e2e/mfa.py`, `.github/workflows/ci.yml`, `.github/dependabot.yml`, `docs/{OPERATIONS,I18N}.md`.

Modified: `http.ts` (2FA step-up, error reporting), `db/{types,collections,schema}.ts`, `services/{auth,member,platform,admin,directory,email}.ts`, `validators`, `auth/{permissions,rate-limit}.ts`, `admin-api.ts` and its offline shim, `primitives.tsx` (Field), `shell.tsx`, `admin.tsx`, `founder.tsx`, `directories.tsx`, `providers.tsx`, home page, three detail pages (JSON-LD), `admin/layout.tsx`, `error.tsx`, `globals.css`, `next.config.ts`, `scripts/db.ts`, env examples, mobile `settings`, `_layout`, `store`, `app.json`, E2E scripts, docs (API, DATABASE, DEPLOYMENT, SECURITY, DESIGN_SYSTEM, ROADMAP, ARCHITECTURE, README).

## Still open after Phase 1

1. **Run the database suites** (`DATABASE_URL=… npm run test:integration`, then the E2E scripts) and fix what fails; this closes the Phase 1 gate.
2. Malware scanning of uploads needs a scanning service (documents are private to owner and reviewers meanwhile).
3. Upload controls on profile, business and verification screens arrive with Phases 2 and 4.
4. Per-minute Vercel Cron needs the Pro plan; otherwise run the worker.
5. Bangla strings added in Phase 1 need review by a Bangla editor; page body copy is still English.
6. 3 moderate advisories remain in Expo build tooling.

---

# MongoDB backend integration (5 Dec 2026): changes, test results, limitations

The pages, components, copy and visual design stay the same. What changed is where the data comes from: the data layer behind them now uses `/api/v1`, MongoDB and server-side authorisation. The only visible changes are the ones that come with real accounts: auth pages that send real emails, error and empty states when a record doesn't exist, and demo-only controls hidden unless demo mode is switched on.

## Test results

| Check | Command | Result |
|---|---|---|
| Web typecheck | `cd apps/web && npx tsc --noEmit` | ✅ clean |
| Unit tests | `npm test` | ✅ 29 / 29 passed (validators, permission matrix, API wrapper incl. CSRF/422/409, crypto + CSV injection, privacy serialisers) |
| Production build | `npm run build` | ✅ succeeds; all pages and API routes dynamic |
| Server without a database | `npm start` with no `DATABASE_URL` | ✅ API returns `503 db_unavailable`; pages show the error state; no crash |
| Offline single-file build | `npm run build:single` | ✅ builds; Playwright run over 47 routes (public, founder dashboards, admin) with 0 failures |
| Mobile typecheck | `cd apps/mobile && npx tsc --noEmit` | ✅ clean |
| Mobile bundle | `npx expo export --platform web` | ✅ succeeds |
| **Integration tests against MongoDB** | `DATABASE_URL=… npm run test:integration` | ⚠️ **not yet run** (21 tests skipped). This environment's network blocks MongoDB downloads and Atlas, and the linked computer was offline. |
| **Browser E2E against the seeded server** | `tests/e2e/smoke.py`, `flows.py` | ⚠️ **not yet run**, same reason |

The 21 integration tests run the real route handlers against a throw-away `ysb_test_*` database. They cover:
- **Accounts:** registration with the age rules, login, session persistence and logout, onboarding (including refusing adult roles for a minor), and profile edits that reject forged fields.
- **Members:** business ownership checks, connections and follows, the mentorship workflow, event capacity with waitlist, promotion and QR check-in, opportunities, learning progress, ideas, and award nominations.
- **Clubs and admin:** campus application, approval and club creation with scoped report review, business verification with notification and audit entry, CMS publish/unpublish, the moderation queue, and directory search.
- **Security and platform:** server-side RBAC (no National Admin escalation, no adult roles for minors), web cookie and mobile bearer sessions with CSRF, password change signing other sessions out, data export without secrets, CSV reports, closing registration from settings, and login rate limiting.

Jury scoring and evaluation correction are covered by unit-level validation only.

**Run them before relying on the backend.**

## New files

**Backend (apps/web/src/lib)**
- `db/` — `client.ts`, `collections.ts`, `types.ts`, `schema.ts` (validators + indexes), `seed.ts`
- `auth/` — `crypto.ts`, `session.ts`, `permissions.ts`, `rate-limit.ts`, `respond.ts`
- `services/` — `auth.ts`, `member.ts`, `club.ts`, `admin.ts`, `catalog.ts`, `me.ts`, `directory.ts`, `serialize.ts`, `platform.ts`, `email.ts`
- `validators/index.ts`, `http.ts`, `api.ts`, `admin-api.ts`, `data.ts`, `initial-state.ts`, `state-shape.ts`

**API** — `apps/web/src/app/api/v1/**/route.ts` (87 route files, 100 method handlers; see `docs/API.md`)

**Pages** — `(auth)/reset-password`, `(auth)/verify-email`, `(auth)/guardian-consent`, `app/error.tsx`

**Shared** — `packages/shared/src/catalog.ts`, `packages/shared/src/state.ts`

**Mobile** — `apps/mobile/src/lib/api.ts`, `apps/mobile/.env.example`

**Offline demo** — `apps/web/single/shims/{store,admin-api,data,api}.ts`

**Tooling & tests** — `apps/web/scripts/db.ts`, `apps/web/vitest.config.mts`, `apps/web/tests/unit/*` (5 files), `apps/web/tests/integration/{api.test,helpers}.ts`, `apps/web/tests/stubs/server-only.ts`, `apps/web/.env.example`

**Docs** — `docs/API.md`, `docs/DATABASE.md`, `docs/DEPLOYMENT.md`, `docs/CHANGES.md`, `docs/archive/postgres-prisma/`

## Modified files

- **Root:** `.env.example`, `.gitignore`, `package.json`, `README.md`
- **Docs:** `ARCHITECTURE.md`, `SECURITY.md`, `ROADMAP.md`
- **Web config:** `apps/web/package.json` (+ lockfile), `next.config.ts` (static export removed, security headers), `single/main.tsx`, `single/vite.config.mts`
- **Web app:** `app/layout.tsx`, `app/sitemap.ts`, `app/robots.ts`; `(auth)/layout`, `login`, `register`, `onboarding`, `forgot-password`; `(public)/layout`, home, `awards`, `news`, `stories`, `search`, `policies/[slug]` and the detail pages `founders`, `startups`, `mentors`, `events`, `opportunities`, `learn`, `campus`, `stories` `[slug]`
- **Web components:** `dash/admin.tsx`, `dash/founder.tsx`, `dash/roles.tsx`, `dash/shell.tsx`; `site/actions.tsx`, `directories.tsx`, `footer.tsx`, `forms.tsx`, `header.tsx`, `lessons.tsx`, `profiles.tsx`, `providers.tsx`, `search.tsx`; `ui/domain.tsx`; `lib/store.ts` (same public API, now API-backed)
- **Shared:** `format.ts` (`todayISO`), `types.ts` (`LearningResource.body`), `index.ts`
- **Mobile:** `package.json` (expo-secure-store), `.gitignore`, `src/lib/store.tsx`, `src/components/{ui,cards}.tsx`, screens `index`, `auth`, `role`, `settings`, `awards`, `opportunities`, `(tabs)/{home,explore,events,network,profile}`, `founders/{index,[slug]}`, `startups/{index,[slug]}`, `events/[slug]`
- **E2E:** `tests/e2e/smoke.py`, `tests/e2e/flows.py`

**Removed:** `prisma/schema.prisma`, `prisma.config.ts` (moved to `docs/archive/postgres-prisma/`).

## Remaining limitations

1. **Database tests not yet run here.** See the table above. Unit tests, builds and the offline smoke run pass, but nothing in this delivery has run against a live MongoDB.
2. ~~File uploads are not connected.~~ API added in Phase 1; screens follow in Phases 2 and 4.
3. **Some admin actions are API-only.** Changing nomination status and jury scoring have endpoints, but the existing admin screens only display them, and no controls were added because the UI was frozen. The same applies to publishing events (the API supports Draft/Published).
4. **Email needs configuration.** Without `RESEND_API_KEY`, verification, reset and guardian-consent links are written to the server log. The `emailNotif` digest setting is stored but no digest job exists.
5. ~~No push notifications.~~ Added in Phase 1.
6. ~~2FA and CSP are not built.~~ Both added in Phase 1. Direct messaging (`messaging` setting) was not part of the prototype and is not built.
7. **The catalog payload grows with the data.** Directories, search and dashboards receive the public catalog in one payload, which is fine for thousands of records. Paginated `/founders`, `/businesses`, `/mentors`, `/events` and `/opportunities` endpoints already exist for scaling.
8. **Policy pages are static.** They still render the existing placeholder copy. The CMS can store pages (`cms_pages`), but the policy routes don't read from it yet.
9. **Mobile business creation** still links to the web app, as the prototype did.
10. **Prisma is not used.** Prisma 7 has no MongoDB connector, so the MongoDB driver + Zod is used instead (see `docs/ARCHITECTURE.md`).
11. **E2E tests depend on the seeded dates.** Seeded events and award deadlines are fixed dates. When they pass, re-seed with adjusted dates or update `packages/shared/src/data.ts`. The integration suite moves the award deadline forward itself.
12. **Historic counters.** The prototype figures that pre-date online records are stored as `*Base` counters on the seeded documents. Real deployments start at zero.
13. ~~Account deletion is not self-service.~~ Added in Phase 1.
