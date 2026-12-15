# Architecture

```
packages/shared  types, section registry, starting content ─┐
packages/core    db, auth, services, jobs, files (server) ──┤
packages/ui      design system, theme, motion ──────────────┤
                                                            ├─► apps/web    (website + member API, Next.js 16)
                                                            ├─► apps/admin  (Admin Panel + CMS, own subdomain)
                                                            └─► apps/mobile (Expo) ── bearer token ──► apps/web /api/v1
                                        both servers ──► the same MongoDB (Atlas)
```

The repository is an npm workspace (`apps/web`, `apps/admin`, `packages/*`; mobile keeps its own install).
The website and the Admin Panel are separate deployments with separate sessions, sharing `packages/core`.
There is no second database. See docs/CMS.md for the Admin Panel and the publishing workflow.

## Layers (packages/core/src)

| Layer | Folder | Responsibility |
|---|---|---|
| Route handlers | `app/api/v1/**/route.ts` | Thin: parse params, call one service, return JSON. Every handler is wrapped in `route()` (`lib/http.ts`). |
| Request pipeline | `http.ts` | Resolves the session, checks permission keys, enforces CSRF (Origin / `x-ysb-client`), rate limits, a 256 KB body limit, strict Zod parsing, and maps errors to status codes. |
| Auth | `auth/` | argon2id hashing, opaque session tokens (SHA-256 stored), cookie/bearer resolution, permission matrix, rate limiter. |
| Validation | `validators/` | Strict Zod schemas, one per write; unknown fields are rejected (mass-assignment protection). |
| Services | `services/` | All business rules: ownership, role scope, safeguarding, state machines, audit, notifications. `catalog.ts` builds the privacy-filtered public catalog; `me.ts` builds a member's private state. |
| Data | `db/` | Typed collections, validators, indexes, seed, numbered migrations. |
| Jobs | `jobs/` | MongoDB-backed queue (email, push, account deletion, retention, safeguarding SLA), run by `npm run worker` or the cron endpoint. |
| Files | `files/` | Upload policy and S3/R2 signing; bytes go browser ↔ storage, never through the server. |
| Edge | `src/proxy.ts`, `src/instrumentation.ts` | Per-request CSP nonce; error reporting for every server error. |
| CMS | `cms/`, `services/cms*.ts`, `services/content.ts` | Section cleaning, workflow rules, preview signing, Markdown; editing services; cached live reads for the website. |
| Client (website) | `apps/web/src/lib/store.ts`, `api.ts` | The same `useDemo()` / `actions` API the UI always used, backed by fetch calls with optimistic updates and rollback. |
| Client (Admin Panel) | `apps/admin/src/lib/api.ts`, `admin-api.ts`, `session.tsx` | `useApi()` data hooks; the signed-in staff member resolved on the server per page load. |

## Rendering and data flow

- **Public pages** are Server Components built from CMS sections (`components/cms/sections.tsx`). They read live content through `services/content.ts` and the catalog through `lib/data.ts` (cached in-process for `CATALOG_CACHE_MS`, invalidated after writes) and call `notFound()` for unknown slugs.
- **Root layout** loads the catalog plus the signed-in member's state on the server and passes it to `<StoreProvider>`, so the first paint already shows the right account with no client-side flash.
- **Client interactions** call `actions.*`, which update the local snapshot optimistically, call the API, then reconcile with `/me/state` (and refresh the catalog when public data changed). On failure the snapshot is rolled back and the server's message is shown as a toast.
- **Admin Panel screens** (apps/admin) load their data from dedicated endpoints with `useApi()` and never receive more than their permission allows.
- **Mobile** keeps the same screens; `src/lib/store.tsx` loads `/catalog` and `/me/state` and calls the same endpoints. The session token lives in the device keychain (expo-secure-store).

## Authentication and authorisation

- Sessions are server-side documents with a sliding 30-day expiry and a TTL index. Logout, password change/reset and suspension revoke them.
- Requests that only an admin permission allows also need a session that passed two-factor in the last 12 hours (`mfa_required` otherwise).
- The role list and scopes come from the database on every request. Changing `localStorage`, AsyncStorage or the active role in the browser has no effect on what the server allows.
- Permission keys (`auth/permissions.ts`) are bundled per role; a handler declares the keys it needs. Scoped checks (own club, coordinator area, business ownership, mentor of a request, assigned juror) happen in services.

## Offline demo build

`apps/web/single/` builds the website pages into one HTML file with Vite. Aliases swap the data modules for shims that keep fictional data in localStorage, and CMS reads for the starting content. It is clearly labelled as a demo, never talks to the API, and has no Admin Panel.

## Why MongoDB driver + Zod (not Prisma)

Prisma ORM 7 ships without MongoDB support; staying on Prisma 6 would pin the project to an end-of-line ORM. The official driver plus strict Zod schemas give typed, validated access, MongoDB-native atomic operations and JSON-schema validators. The earlier PostgreSQL/Prisma schema is kept for reference in `docs/archive/postgres-prisma/`.
