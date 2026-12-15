# Security & safeguarding checklist

Status of each control in the MongoDB-backed implementation. Unchecked items are still open (see also `docs/CHANGES.md` → remaining limitations).

## Authentication
- [x] argon2id password hashing (`@node-rs/argon2`); login timing is equalised when the account doesn't exist
- [x] Opaque session tokens; only the SHA-256 hash is stored; 30-day sliding expiry with TTL cleanup
- [x] Web: httpOnly, SameSite=Lax cookie, `Secure` + `__Host-` prefix in production. Mobile: bearer token in expo-secure-store (never AsyncStorage)
- [x] Email verification, password reset (1 h, single-use tokens, revokes all sessions), password change (revokes other sessions)
- [x] Generic login error; account lockout for 15 min after 8 failures; rate limits per IP and per email
- [x] Forgot-password never reveals whether an account exists
- [x] Demo logins only for `isDemo` seed accounts and only when `DEMO_LOGIN_ENABLED=true`
- [x] Two-factor authentication (TOTP, RFC 6238) required for admin permissions: step-up every 12 h, replay-proof codes, 10 single-use recovery codes, secrets AES-256-GCM encrypted at rest, enrolment needs the password, admin reset is audit-logged

## Authorisation
- [x] Permission checks in every route handler; roles read from the database, never from the client
- [x] Scoped roles: club roles limited to their club, coordinators to their district/division, business edits to its founders, mentorship transitions to the mentor/mentee, evaluations to the assigned juror
- [x] National Admin cannot be granted or removed through the API; suspended accounts lose all sessions
- [x] Adult-only roles (mentor, investor, coordinators, admin) refused for under-18 accounts on onboarding and on admin role changes
- [x] Client role gates remain only for UX

## Request hygiene
- [x] Strict Zod validation on every body (unknown keys rejected → no mass assignment of `roles`, `verification`, `status`, `featured`…)
- [x] MongoDB `$jsonSchema` validators as a second layer; ids parsed as ObjectIds (no operator injection)
- [x] CSRF: cookie-authenticated writes need a same-origin `Origin` or the `x-ysb-client` header
- [x] Rate limits on auth, reports, public forms, connection requests and general writes
- [x] 256 KB body limit; security headers (nosniff, frame-deny, referrer policy, permissions policy, HSTS in production)
- [x] CSV exports neutralise spreadsheet formulas (`=`, `+`, `-`, `@`)
- [x] Content-Security-Policy with a per-request nonce and `strict-dynamic` (src/proxy.ts); inline style attributes only via `style-src-attr`; violation reports to `/api/v1/csp-report/`; `CSP_MODE=report-only` for rollouts
- [x] JSON-LD structured data escaped so member text can't close the `<script>` tag
- [x] Demo logins and demo seeding refused when `APP_ENV=production`; production builds refuse `NEXT_PUBLIC_DEMO_MODE=true`

## Data protection
- [x] Email and phone never appear in public payloads; privacy settings applied server-side in the catalog and directory APIs
- [x] Members-only profiles are excluded from anonymous responses; private profiles are excluded everywhere except to their owner and admins
- [x] Members can export their data (`/me/export`)
- [x] Secrets only in environment variables; `.env*` git-ignored; no credentials in the repository
- [x] Self-service account deletion (web and mobile) with a 30-day grace period, then anonymisation; files removed from storage
- [x] Retention jobs: abandoned uploads (24 h), verification documents (90 days after the decision), read notifications (365 days)

## Children & safeguarding
- [x] Under-13 sign-ups refused; under-18 requires a guardian email, profiles default to private and can't be made public
- [x] Guardian consent email and consent record; in-person events require consent for minors
- [x] Adults cannot send connection requests to minors; minors can't hold adult-only roles
- [x] School/minor club applications require institutional approval and safeguarding confirmation
- [x] "Safeguarding concern" reports are flagged, prioritised in the moderation queue and audit-logged
- [x] Safeguarding cases with a 24-hour response target; leads (National Admins + `SAFEGUARDING_EMAIL`) alerted by email and in-app on opening and again if overdue; alerts carry no case details

## Integrity
- [x] Verified badge only after an admin decision; decisions recorded in `verification_decisions`
- [x] Append-only audit log (`audit_logs`), inserted by the service layer only; restricted DB role documented in `docs/DATABASE.md`
- [x] Jury evaluations lock on submission; corrections create a superseding record with a reason
- [x] Atomic event-seat counter (no overbooking under concurrency); one active nomination per business per category (unique index)

## Platform
- [x] File uploads through private R2/S3 with 5-minute signed URLs, per-purpose type and size limits, server-side magic-byte check after upload (mismatches deleted), no SVG/HTML, safe download names
- [ ] Malware scanning of uploads (needs a scanning service; private documents are only served to their owner and reviewers)
- [x] CI: typecheck, unit tests, integration tests (when a test cluster secret is set), build, `npm audit --audit-level=high`; Dependabot weekly
- [x] Error reporting (JSON logs + optional Sentry, no personal data) and an operations runbook with backups and restore drills (docs/OPERATIONS.md)
- [ ] Legal review of policies (pages remain "draft for consultation")
