# Youth Startup Bangladesh (YSB)

**Where Young Ideas Become Ventures.**
An interactive, high-fidelity product prototype for Bangladesh's national youth entrepreneurship development and networking platform. It includes a public website, role-based web dashboards, a separate Admin Panel with a full website CMS (on its own subdomain), an Expo mobile app, and a shared design system.

> **Status.** The web app, API and mobile app run on a real backend: **Next.js route handlers + MongoDB** (Atlas). Accounts, roles, profiles, businesses, networking, mentorship, events, awards, campus clubs, CMS and the National Admin panel all read and write MongoDB, and permissions are enforced on the server. A fictional **demo dataset** can be seeded for development; it is flagged `isDemo` and never mixed up with real members. The single-file HTML build remains an **offline demo** that needs no server.

## What's inside

```
youth-startup-bangladesh/
├── apps/
│   ├── web/        Public website, member dashboards and /api/v1 (Next.js 16 · Tailwind CSS v4)
│   │   └── single/ Vite build → the website as ONE self-contained HTML file (offline demo)
│   ├── admin/      Admin Panel + website CMS on its own subdomain (admin.<domain>), separate sessions
│   └── mobile/     Expo SDK 58 · Expo Router · React Native 0.88 · TypeScript
├── packages/
│   ├── core/       Server code shared by web and admin: db (MongoDB), auth, services, validators, jobs, files, CMS
│   ├── ui/         Design system components, theme, motion
│   └── shared/     Types, CMS section registry and starting content, Bangladesh geography, demo data, formatters
├── docs/           Architecture, API, database, deployment, design system, roles, security, roadmap
└── tests/e2e/      Playwright smoke + interaction tests (apps/web/tests has unit + integration tests)
```

Every app imports `@ysb/shared`. Colours, types and demo records therefore stay identical on web, admin and mobile. The website and Admin Panel are an npm workspace: run `npm install` once at the root.

## Quick start

Requires Node 20+ (tested on Node 22) and a MongoDB Atlas cluster or local replica set. Full instructions: **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**.

```bash
cp .env.example apps/web/.env.local        # set DATABASE_URL (mongodb+srv://…/ysb)
cp .env.example apps/admin/.env.local      # same values; APP_URL=http://localhost:3001
npm install                                 # at the repository root (workspaces)
npm run dev:admin                           # Admin Panel + CMS at http://localhost:3001 (separate terminal)
cd apps/web
npm run db:setup                            # collections, validators, indexes
npm run db:migrate                          # data migrations
npm run db:seed                             # optional: fictional demo data + demo logins
npm run dev                                 # http://localhost:3000  (site + /api/v1)
npm run build && npm start                  # production
npm run lint                                # TypeScript check
npm test                                    # unit tests
DATABASE_URL=… npm run test:integration     # API + database workflow tests

# Mobile (same accounts and data)
cd apps/mobile
cp .env.example .env                        # EXPO_PUBLIC_API_URL=http://<your-LAN-IP>:3000
npm install
npx expo start
npm run typecheck
```

### Offline single-file demo

```bash
cd apps/web
npm run build:single     # → apps/web/single/dist/index.html
```

The whole web app in **one self-contained `index.html`**, for demos without a server. It uses the fictional demo records and keeps changes in the browser's localStorage only — it never connects to the database. It reuses the same pages and components; only the data layer (`@/lib/store`, `@/lib/data`, `@/lib/api`, `@/lib/admin-api`) is swapped for offline shims in `single/shims/`.

### Demo accounts (seeded development/staging only)

After `npm run db:seed`, sign in with any of these and the password from `SEED_DEMO_PASSWORD` (default `demo1234`). With `DEMO_LOGIN_ENABLED=true` and `NEXT_PUBLIC_DEMO_MODE=true` the login page also shows one-click demo buttons. Never enable these in production.

| Role(s) | Email |
|---|---|
| Founder + Co-founder | nusrat@demo.ysb |
| Student + Campus Ambassador | tanvir@demo.ysb |
| Mentor | farhana@demo.ysb |
| Investor + Mentor | imran@demo.ysb |
| Club Admin + Student + Ambassador | sadia@demo.ysb |
| Faculty Advisor | mizan@demo.ysb |
| District Coordinator (Sylhet) | arif@demo.ysb |
| Divisional Coordinator (Rajshahi) | shamima@demo.ysb |
| National Admin | admin@demo.ysb |

## Features

**Public website (≈170 static pages):** Home, About (mission, vision, objectives, governance, leadership placeholders), Founder Directory and profiles, Startup Directory and profiles, Mentor Directory and profiles, Campus Network, institution pages and the club application form, Programs, Events and event detail with registration, National Startup Awards and the nomination form, Opportunities, Learning Hub with course progress, Founder Stories, News, Contact, global search (⌘K) with recent searches, policy pages, verification-badge explainer, a live design-system page, sitemap, robots and JSON-LD.

**Directories:** search, dependent Division → District filters, category, stage, institution and founder-type filters, verified-only, sorting, grid/list views, pagination and empty states.

**Auth & onboarding:** login with validation, registration with password strength and age check (under-18 → guardian email and private-by-default), forgot password (delivery not connected), and multi-select role onboarding.

**Dashboards (role-aware sidebar, role switcher):**
- *Founder:* overview, profile editor with privacy controls, **multiple businesses** (create, edit, team), network (requests, sent, following, discover), mentorship, events with a demo ticket, award nominations with a status tracker, opportunities tracker, saved items, notifications, settings and data export.
- *Student:* club, startup-ideas notebook, competitions, learning, certificates.
- *Mentor:* availability, request inbox (accept + schedule, decline), sessions, expertise.
- *Investor:* verified-only deal discovery and intro requests.
- *Club admin / faculty / ambassador:* member approvals, executive committee, Monthly Startup Market (approve, record BDT sales, announce winner), activity reports.
- *District / divisional coordinator:* area overview, campuses, report review.
- *National admin:* platform overview, analytics, users and roles (permission matrix), moderation, verification queue (founder, business, mentor), campus application workflow, events with attendance, awards, jury (locked scores), mentors, CMS with a moderation queue, CSV reports, an append-only audit log and platform settings.

**Mobile (Expo):** Splash, Onboarding, Auth, Role selection, Home feed, Explore, Founder Directory, Startup Directory, Founder Profile, Business Profile, Network, Events and event detail, Awards, Mentorship, Opportunities, Notifications, My Dashboard and Settings. Bottom tabs are Home · Explore · Network · Events · Profile.

**Bilingual:** an EN/বাংলা toggle switches the navigation, hero, CTAs and footer, and sets `<html lang>` so Hind Siliguri applies. BDT is formatted with South-Asian grouping, and Bangla numerals are available.

## Backend

- **API:** `/api/v1/*` — documented in [docs/API.md](docs/API.md).
- **Database:** MongoDB, 50 collections with validators and indexes — [docs/DATABASE.md](docs/DATABASE.md).
- **Auth:** argon2id password hashes, opaque server-side sessions (httpOnly cookie on web, bearer token in the device keychain on mobile), email verification, password reset, guardian consent for members under 18, account lockout and rate limiting.
- **Authorisation:** every request resolves the member's roles from the database; permission bundles in `apps/web/src/lib/auth/permissions.ts`; club and coordinator roles are scoped.
- **Audit:** every administrative decision is appended to `audit_logs`; no API edits or deletes entries.
- **Production controls:** admin two-factor, nonce CSP, private file storage with signed URLs, background jobs, account deletion, retention, safeguarding cases, monitoring, backups — see [docs/OPERATIONS.md](docs/OPERATIONS.md).

## Testing

```bash
cd apps/web
npm run lint                                  # TypeScript
npm test                                      # 46 unit tests
DATABASE_URL=… npm run test:integration       # 27 API + database workflow tests against a throw-away database
npm run build                                 # production build
cd ../mobile && npm run typecheck

# Browser E2E against a seeded server in demo mode (see docs/DEPLOYMENT.md §5)
python3 tests/e2e/smoke.py && python3 tests/e2e/flows.py
```

## Limitations (honest list)

See [docs/CHANGES.md](docs/CHANGES.md) for the full list. In short: the database integration and browser E2E suites have not yet been run against a live MongoDB (do this first); upload screens arrive in later phases (the API is ready); uploads are not malware-scanned; Bangla covers navigation and page titles but not body copy yet; and jury scoring and nomination status changes are API-only in the admin UI.

See `docs/` for architecture, API, database, deployment, design system, roles, security checklist and roadmap.
