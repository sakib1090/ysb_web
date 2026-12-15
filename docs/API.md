# YSB API (v1)

Base path: `/api/v1/` on the web app's origin. The web app and the Expo mobile app use the same endpoints and the same MongoDB database.

The **Admin Panel** (`apps/admin`, its own origin such as `admin.youthstartupbd.org`) serves `/api/v1/auth/*` (staff sign-in, two-factor), `/api/v1/catalog/`, `/api/v1/files/:id/` and every `/api/v1/admin/*` endpoint below, including the website CMS. Its sessions are separate: cookie `ysb_admin` (`__Host-ysb_admin` in production), sessions marked `admin`, 12 hours, staff roles only; the browser client sends `x-ysb-client: admin`. Outside production, scripts can send `x-ysb-client: script` to `/auth/login` to receive a bearer token instead of a cookie.

## Conventions

| | |
|---|---|
| Trailing slash | The app runs with `trailingSlash: true`, so call paths **with** a trailing slash (`/api/v1/catalog/`). Both bundled clients do this automatically. |
| Success | `200 { "ok": true, "data": … }` |
| Error | `{ "ok": false, "error": { "code", "message", "fields?" } }` with status `400` bad request, `401` not signed in, `403` forbidden, `404` not found, `409` conflict/duplicate, `413` too large, `422` validation (`fields` maps field → message), `429` rate limited (`Retry-After` header), `503` database unavailable, `500` unexpected. |
| Web auth | httpOnly `ysb_session` cookie (`__Host-ysb_session` in production), `SameSite=Lax`, `Secure` in production. Cookie-authenticated `POST/PUT/PATCH/DELETE` must come from the app's own `Origin` **or** carry `x-ysb-client: web` (CSRF defence). |
| Mobile auth | Send `x-ysb-client: mobile` to `/auth/login`, `/auth/register` or `/auth/demo-login`; the response includes `data.token`. Send it as `Authorization: Bearer <token>`. Tokens are opaque; only their SHA-256 hash is stored. |
| Validation | Every body is validated with a **strict** Zod schema (`packages/core/src/validators`). Unknown keys are rejected with `422`, so clients cannot set fields such as `verification`, `roles`, `featured` or `status`. |
| Authorisation | Resolved from the database session on every request. Permission keys are listed in `packages/core/src/auth/permissions.ts`. Club roles are scoped to the member's club; coordinators to their district/division. |
| Rate limits | MongoDB-backed fixed windows: login 10 / 15 min per IP **and** 5 / 15 min per email; registration 5 / h; password reset 5 / h; reports & public forms 10 / h; connection-type requests 40 / h; general writes 120 / min per user; two-factor attempts 6 / 15 min per member; uploads 30 / h; deletion requests 5 / h. |
| Admin two-factor | Every request that is allowed **only** through an admin permission needs a session that passed a two-factor check in the last `ADMIN_MFA_HOURS` (12). Otherwise: `403 { code: "mfa_required" }`. Turned off only by the `twoFA` platform setting. |

IDs are MongoDB ObjectIds as 24-char hex strings. People in the network APIs are addressed by **person key**: their founder-profile id if they have one, otherwise their user id (this matches the keys in `/me/state`).

## Auth

| Method | Path | Access | Body | Notes |
|---|---|---|---|---|
| POST | `/auth/register/` | public · rate-limited | `{ name, email, password, dateOfBirth (YYYY-MM-DD), guardianEmail?, acceptTerms: true }` | 13+ only; under-18 requires a guardian email, gets a private profile and a guardian consent email. Creates a session. |
| POST | `/auth/login/` | public · rate-limited | `{ email, password }` | Generic error message; account locks for 15 min after 8 failures. |
| POST | `/auth/demo-login/` | public · only if `DEMO_LOGIN_ENABLED=true` | `{ email }` | Signs into seeded `isDemo` accounts only. |
| POST | `/auth/logout/` | any | — | Revokes the current session. |
| GET | `/auth/session/` | any | — | `{ me, activeRole }` or `{ me: null }`. |
| POST | `/auth/forgot-password/` | public | `{ email }` | Always `200` (no account enumeration). Emails a 1-hour single-use link. |
| POST | `/auth/reset-password/` | public | `{ token, password }` | Signs the account out everywhere. |
| POST | `/auth/change-password/` | signed in | `{ currentPassword, newPassword }` | Signs other sessions out. |
| POST | `/auth/verify-email/` | public | `{ token }` | Confirms the email address. |
| PUT | `/auth/verify-email/` | signed in | — | Re-sends the confirmation email. |
| POST | `/auth/guardian-consent/` | public | `{ token }` | Records parent/guardian consent for a member under 18. |

## Two-factor authentication

| Method | Path | Access | Body | Notes |
|---|---|---|---|---|
| GET | `/auth/2fa/` | signed in | — | `{ enabled, required, verified, recoveryCodesLeft }` |
| POST | `/auth/2fa/setup/` | signed in · 6 / 15 min | `{ password }` | Returns `{ secret, otpauthUri, qr }` (QR as a data URL). Password required so a stolen session can't enrol another phone. |
| POST | `/auth/2fa/enable/` | signed in | `{ code }` | First code from the app. Returns 10 single-use `recoveryCodes` (shown once) and marks this session verified. |
| POST | `/auth/2fa/verify/` | signed in | `{ code }` | 6-digit code (never accepted twice) or a recovery code (consumed). |
| POST | `/auth/2fa/recovery-codes/` | signed in | `{ code }` | Replaces all recovery codes. |
| POST | `/auth/2fa/disable/` | signed in | `{ code, password }` | Refused for admins while `twoFA` is on. |
| DELETE | `/admin/users/:id/2fa/` | `roles.manage` | — | Reset after a lost phone; signs the member out everywhere. Audit-logged. |

## Current member

| Method | Path | Access | Body |
|---|---|---|---|
| GET | `/me/state/` | signed in | — Returns `MeState` (`packages/shared/src/state.ts`): account, active role, connections, requests, follows, event registrations + ticket codes, mentorship, saved/applied opportunities, nominations, club context, ideas, notifications, lesson progress, privacy, preferences, reports. |
| POST | `/me/onboarding/` | signed in | `{ roles[], districtId?, institution?, headline?, interests? }` — creates founder/mentor profiles. Adult-only roles are refused for minors; club executive and coordinator roles are admin-granted. |
| PATCH | `/me/profile/` | `profile.manage_own` | `{ headline?, bio?, districtId?, institution?, education?, skills?, interests?, languages? }` |
| PATCH | `/me/preferences/` | signed in | `{ lang?, activeRole?, notifPrefs?, privacy?, pushSearch?, clearSearches? }` |
| GET | `/me/export/` | signed in | Downloads the member's data as JSON (no password hash). |
| POST | `/notifications/:id/read/` | signed in | `:id` = notification id or `all`. |
| GET / POST / DELETE | `/me/account-deletion/` | signed in | POST `{ password, confirm: "DELETE", reason? }` schedules deletion in 30 days (emails a confirmation); DELETE cancels; GET → `{ scheduledFor }`. National Admins are refused. |
| POST / DELETE | `/me/push-tokens/` | signed in | `{ token: "ExponentPushToken[…]", platform }` registers this phone; DELETE `{ token }` removes it (on sign-out). |
| GET | `/me/files/` | signed in | The member's uploads. |

## Files

Uploads go straight from the browser to private object storage (Cloudflare R2/S3) with short-lived signed URLs. Accepted types and sizes per purpose: avatar, business logo (PNG/JPEG/WebP, 2 MB, public); event and CMS images (5 MB, public); pitch deck (PDF/PPTX, 20 MB, private); verification document (PDF/PNG/JPEG, 10 MB, private). SVG and HTML are never accepted.

| Method | Path | Access | Body / notes |
|---|---|---|---|
| POST | `/files/` | signed in · 30 / h | `{ purpose, name, type, size, subjectId? }` → `{ file, upload: { method: "PUT", url, headers, expiresAt } }`. Business logos and pitch decks need `subjectId` = a business you founded. Event/CMS images need the matching admin permission. `503 storage_unavailable` until storage is configured. |
| PUT | *(the signed `upload.url`)* | browser → storage | Send the bytes with exactly the `Content-Type` given; the URL expires in 5 minutes. |
| POST | `/files/:id/complete/` | owner | The server checks the stored size and the file's first bytes; a mismatch deletes the object and returns `400`. |
| GET | `/files/:id/` | public files: anyone · private: owner and reviewers | `302` to a 5-minute download URL (or the CDN URL for public files). `?json=1` returns `{ url }`. |
| DELETE | `/files/:id/` | owner or `moderation.manage` | Deletes the stored object. |

## Directory & content (public)

| Method | Path | Notes |
|---|---|---|
| GET | `/catalog/` | Full public catalog (founders, businesses, mentors, institutions, clubs, published events/opportunities/learning/stories/news, award edition & categories, hall of fame, impact figures). Signed-in members also see members-only profiles. Privacy is applied server-side. |
| GET | `/founders/` | Paginated: `q, division, district, type, verified=1, sort=az, page, limit≤50` |
| GET | `/founders/:slug/` | One founder (by slug or id). |
| POST | `/founders/:idOrSlug/views/` | Counts a profile view (de-duplicated per visitor for 6 h). |
| GET | `/businesses/` | Paginated: `q, division, district, category, stage, model, verified=1, sort=featured\|newest\|az` |
| GET | `/businesses/:id/` | One business (id or slug). |
| GET | `/mentors/` | Paginated: `q, expertise, availability, stage, division, district` |
| GET | `/events/` | Paginated: `q, type, mode, division, district, when=past` |
| GET | `/opportunities/` | Paginated: `q, type, status` |
| GET | `/search/?q=` | Text search across founders, businesses, mentors, events, opportunities (MongoDB text indexes). |
| GET | `/health/` | Database ping. |

## Businesses, networking, mentorship

| Method | Path | Access | Body |
|---|---|---|---|
| POST | `/businesses/` | `business.create` | `{ name, tagline, description, category, stage, model, districtId, founded, website?, products[], targetMarket? }` → `{ id, slug }`. Starts as **pending verification**. |
| PATCH | `/businesses/:id/` | founder of that business | any subset of the above (+ `industry`) |
| POST | `/businesses/:id/team/` | founder of that business | `{ name, role }` |
| DELETE | `/businesses/:id/team/?name=` | founder of that business | — |
| POST | `/people/:key/connection/` | signed in | `{ note? }` — respects the target's connection policy; adults cannot request minors. Accepts automatically if they already asked you. |
| DELETE | `/people/:key/connection/?mode=cancel\|remove` | signed in | Withdraw a pending request or remove an accepted connection. |
| POST | `/people/:key/respond/` | signed in | `{ accept }` |
| PUT / DELETE | `/people/:key/follow/` | signed in | Follow / unfollow. |
| POST | `/collaboration-requests/` | signed in | `{ toFounderId, kind, message (20+) }` |
| POST | `/intro-requests/` | `investor.discover` | `{ businessId (verified only), note (20+) }` |
| POST | `/reports/` | public | `{ subject, subjectType, subjectId?, reason, detail? }` — safeguarding reports are escalated and audit-logged. |
| POST | `/mentorship-requests/` | `mentorship.request` | `{ mentorId, topic, message (30+) }` |
| PATCH | `/mentorship-requests/:id/` | mentee (`Withdrawn`) or the mentor (`Accepted`, `Declined`, `Scheduled` + `slot`, `Completed`) | `{ status, slot? }` — enforced state machine. |
| POST | `/mentorship-requests/:id/feedback/` | mentee, once, after completion | `{ rating?, comment? }` |
| PATCH | `/mentor/profile/` | `mentorship.respond` | `{ availability?, expertise?, topics?, preferredStages? }` |

## Events, opportunities, learning, ideas, awards

| Method | Path | Access | Body |
|---|---|---|---|
| POST | `/events/:slug/registration/` | signed in | `{ team?, consent: true }` → `{ status: "Registered" \| "Waitlisted" }`. Seats are claimed atomically; under-18s need guardian consent for in-person events. |
| DELETE | `/events/:slug/registration/` | signed in | Cancels and promotes the earliest waitlisted member. |
| GET | `/events/:slug/ticket/` | signed in | `{ code, status, event, holder }` — the code is what the QR encodes. |
| PUT / DELETE | `/opportunities/:slug/save/` | signed in | Save / unsave. |
| PUT | `/opportunities/:slug/application/` | signed in | `{ status }` |
| PUT | `/learning/:slug/progress/` | signed in | `{ lesson, done }` |
| POST | `/ideas/` · DELETE `/ideas/:id/` | signed in (owner) | `{ title, problem, stage }` |
| POST | `/award-nominations/` | founder of the business | `{ categoryId, businessId, statement (50+), coi: true }` — one active nomination per business per category; refused after nominations close. |
| DELETE | `/award-nominations/:id/` | nominator | Withdraws (until it passes review). |
| POST | `/jury/assignments/:id/evaluation/` | the assigned jury member | `{ scores: { criterion: 0–10 }, comment?, coiConfirmed: true }` — locked once submitted. |

## Campus network

| Method | Path | Access | Body |
|---|---|---|---|
| POST | `/campus-applications/` | public (linked to the member if signed in) | `{ institution, type, districtId, clubName, organiser, advisor, motivation, activities?, minorsInvolved, institutionalApproval?, safeguardingConfirmed?, safeguardingLead? }` — school clubs need approval + safeguarding lead. |
| POST | `/clubs/:id/join/` | signed in | Creates a pending membership. |
| POST | `/club/members/` | `club.manage_members` (own club) | `{ name, dept, year, status? }` |
| PATCH / DELETE | `/club/members/:id/` | `club.manage_members` (own club) | `{ status }` — executives can't be removed here. |
| POST | `/club/committee-requests/` | `club.manage_members` | `{ note? }` — notifies the faculty advisor. |
| POST | `/club/market/` | club member | `{ venture, product }` |
| PATCH | `/club/market/:id/` | `club.market.manage` | `{ status?, sales? }` |
| POST | `/club/market/announce/` | `club.market.manage` | Announces the best seller and notifies members. |
| POST | `/activity-reports/` | `club.reports.write` | `{ title, period, highlights? }` |
| PATCH | `/activity-reports/:id/` | club (`Submitted`) / coordinator in area (`Reviewed`) | `{ status }` |
| POST | `/contact/` · `/newsletter/` | public | Contact form → `contact_messages`; digest sign-up → `newsletter_subscribers`. |

## National Admin

All require the listed permission (only National Admin holds them by default). Every decision is written to the append-only audit log.

| Method | Path | Permission | Body / notes |
|---|---|---|---|
| GET | `/admin/overview/` | `audit.view` | Live counts, 6-month growth, members by division, recent audit. |
| GET | `/admin/analytics/` | `analytics.view` | Active members (30 d), districts reached, attendance rate, registrations by month, top districts, businesses by category, members by role. |
| GET | `/admin/users/?q=&role=` | `users.manage` | Up to 500 members + total. |
| PATCH | `/admin/users/:id/status/` | `users.manage` | `{ status, reason? }` — suspension revokes all sessions. |
| PUT | `/admin/users/:id/roles/` | `roles.manage` | `{ roles[] }` — National Admin can't be granted/removed here; adult-only roles refused for minors. |
| GET | `/admin/permissions/` | `roles.manage` | Permission matrix. |
| GET / POST | `/admin/moderation/` · `/admin/moderation/:id/` | `moderation.manage` | `{ action: "dismiss" \| "remove", note? }` |
| GET / POST | `/admin/verification/:kind/` · `/:kind/:id/` | `verification.decide` | kind = `founders` \| `businesses` \| `mentors`; `{ status, note? }`. Records `verification_decisions`, notifies owners. |
| GET / PATCH | `/admin/campus-applications/` · `/:id/` | `campus.applications.review` | `{ status, note? }` — approval creates the institution (if new), the club, and grants the applicant `club_admin`. |
| GET / POST | `/admin/events/` | `events.manage` | Create `{ title, type, date, capacity, … status: Draft \| Published }` |
| PATCH | `/admin/events/:id/` | `events.manage` | Any event field, incl. `status`. |
| GET | `/admin/events/:id/participants/` | `events.manage` / `events.attendance` | |
| POST | `/admin/events/:id/attendance/` | `events.manage` / `events.attendance` | `{ ticketCode }` (QR scan) or `{ registrationId }` |
| GET / PATCH | `/admin/awards/nominations/` · `/:id/` | `awards.manage` | `{ status }` — Finalist/Winner blocked until all jury evaluations are in. |
| GET | `/admin/jury/` | `awards.manage` | Jury progress and locked evaluations. |
| POST | `/admin/jury/assignments/` | `awards.manage` | `{ juryId, nominationId }` |
| POST | `/admin/jury/assignments/:id/correction/` | `awards.manage` | `{ scores, reason }` — creates a superseding evaluation; the original is never edited. |
| GET | `/admin/mentors/` | `users.manage` | |
| GET / POST | `/admin/content/` | `content.publish` | Lists + moderation queue; create `{ kind, title, slug?, body?, seoTitle?, seoDescription?, status }` |
| PATCH / PUT | `/admin/content/:kind/:id/` | `content.publish` | `{ status }` or full update. kind = `stories` \| `news` \| `learning` \| `pages` |
| GET | `/admin/audit/?q=` | `audit.view` | Latest 1,000 entries. There is no endpoint that edits or deletes audit entries. |
| GET | `/admin/safeguarding/?status=closed` | `moderation.manage` | Safeguarding cases, most urgent first (open ones by default), with `dueAt`, `overdue` and timeline. |
| PATCH | `/admin/safeguarding/:id/` | `moderation.manage` | `{ status?, assignToMe?, note? }` — appended to the case timeline and the audit log; closing marks the report actioned. |
| GET | `/admin/system/` | `settings.manage` | Integrations, job queue counts and oldest due job, migration status. |
| GET / PUT | `/admin/settings/` | `settings.manage` | `{ publicReg?, schools?, investorVis?, messaging?, emailNotif?, twoFA? }` |
| GET | `/admin/exports/:key/` | `reports.export` (or users/awards/audit) | CSV: `division-summary`, `district-performance`, `campus-performance`, `event-performance`, `membership-growth`, `founder-ecosystem-growth`. Formula-injection safe. |

## Website CMS (Admin Panel)

Base `/api/v1/admin/cms/` on the Admin Panel origin. Every endpoint needs an Admin Panel session, the listed permission and a recent two-factor check. The services check the exact permission again (edit vs review vs publish) and write the audit log. Bodies are validated by `packages/core/src/validators/cms.ts`, then cleaned against the section registry. Guide: docs/CMS.md.

| Method | Path | Permission (any of) | Notes |
|---|---|---|---|
| GET | `review-count/`, `review/` | `content.view` | Items in review / approved / scheduled. |
| GET, PUT | `settings/` | `settings.website`, `settings.manage` | Website settings. Changing `requireApproval` needs `settings.manage`. |
| GET, POST | `pages/` | view / `content.edit` | List; create `{ title, slug?, template }` (blank, information, programme, campaign). |
| GET, PUT, DELETE | `pages/:id/` | view / edit / `content.publish` | Edit view (draft + live), save draft `{ title?, slug?, sections?, seo? }`, delete (custom, not live). |
| POST | `pages/:id/action/` | edit, review or publish | `{ action: submit \| approve \| return \| publish \| schedule \| unpublish \| archive \| restore, note?, at? }`. `at` is ISO 8601, at least a minute ahead. Publishing checks required fields. |
| POST | `pages/:id/duplicate/`, `pages/:id/preview/` | edit / view | Copy as a draft; 30-minute signed preview link `{ url }`. |
| GET | `pages/:id/revisions/` | view | Versions, newest first. |
| GET, POST | `articles/:kind/` | view / edit | `kind` = `news` or `stories`. |
| GET, PUT, DELETE | `articles/:kind/:id/` | view / edit / publish | Draft fields: title, slug, category, author, excerpt, bodyMd (Markdown), coverMediaId, featured, seoTitle, seoDescription, canonical, noindex. |
| POST | `articles/:kind/:id/action/`, `…/preview/`; GET `…/revisions/` | as pages | Same workflow as pages. |
| POST | `revisions/:id/restore/` | edit | Turns a version into a new draft (blocks need publish). |
| GET, PUT | `navigation/:menu/` | view / publish | `menu` = `header` or `footer`; `{ items: [{ id, label, label_bn?, href, parentId?, description?, description_bn? }] }`. |
| GET, POST; PUT, DELETE | `blocks/`; `blocks/:id/` | view / publish | Reusable sections `{ name, section }`. Delete refused while used. |
| GET | `media/?q=&category=&kind=` | view | Library with categories. |
| POST | `media/upload/` → PUT to storage → `media/finish/` | `media.upload`, `media.manage` | `{ name, type, size }` → signed upload; then `{ fileId, alt, caption?, category?, width?, height? }`. Alt text required for images. `503` until storage is configured. |
| GET, PATCH, DELETE | `media/:id/` | view / upload / upload | Details with "used on"; update alt/caption/category; delete (refused while used; own uploads unless `media.manage`). |
| POST | `media/:id/replace/` | upload | `{ fileId, width?, height? }` swaps the file everywhere. |
| GET, POST | `modules/:kind/` | view / edit | `kind` = programmes, faqs, testimonials, partners, team. Publishing (`publish: "Published"`) needs `content.publish`; testimonials need `consent.recorded`. |
| PUT, DELETE | `modules/:kind/:id/`; PUT `modules/:kind/order/` | edit / publish | Update, delete, reorder `{ ids }`. |
| GET, POST; PUT, DELETE | `announcements/`; `announcements/:id/` | view / edit / publish | `{ text, text_bn?, linkLabel?, href?, tone, startsAt?, endsAt?, publish?, notifyMembers? }`. |
| GET; PUT | `policies/`; `policies/:id/` | view / edit | Save a draft `{ title?, body? }`. |
| POST | `policies/:id/publish/`, `policies/:id/preview/`; GET `policies/:id/revisions/` | publish / view / view | Publish creates version n+1 effective today `{ legalReviewed? }`. |

Unknown paths return `404`, a known path with the wrong method `405`.

The website reads only live content (`packages/core/src/services/content.ts`). Public routes added: `/p/:slug/` (custom pages), `/news/:slug/`, `/policies/:slug/` (from the database), `/preview/:token/` (signed, noindex). `/admin/*` on the website redirects (308) to the Admin Panel.

## Platform endpoints

| Method | Path | Access | Notes |
|---|---|---|---|
| GET / POST | `/internal/jobs/run/` | `Authorization: Bearer $CRON_SECRET` | Runs due background jobs (Vercel Cron). `404` without the secret or when `CRON_SECRET` is unset. |
| POST | `/csp-report/` | browsers | Content-Security-Policy violation reports; logged, never stored. |
| POST | `/client-errors/` | anyone · 20 / h per IP | Error-boundary reports from the browser: `{ message, digest?, path?, stack? }`. |
