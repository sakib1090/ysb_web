# Roadmap & status

## Done
- [x] Monorepo with shared tokens, types, geography and demo seed data
- [x] Design system and a live reference page
- [x] Public website: all modules, SEO metadata, database-backed sitemap, robots, JSON-LD
- [x] **MongoDB backend**: 44 collections with validators and indexes, setup/seed/drop-demo scripts
- [x] **Real auth**: registration, login/logout, argon2id, server sessions, email verification, password reset/change, guardian consent, lockout, rate limits
- [x] **Server-side RBAC** with scoped roles; admin-granted roles; under-18 rules enforced on the server
- [x] REST API `/api/v1` (100 handlers) used by both web and mobile
- [x] Founders & multi-business management, networking, mentorship, campus clubs, events (atomic seats, waitlist, QR tickets, check-in), awards & jury, opportunities, learning, ideas
- [x] National Admin: users & roles, verification, moderation, campus applications, events, awards, jury, CMS, CSV reports, append-only audit, settings
- [x] Mobile app on the same API with keychain token storage
- [x] Unit tests (29) and database integration tests (21); Playwright smoke and flow tests adapted to the server
- [x] Offline single-file demo build kept, clearly labelled

## Phase 1: production readiness (built; gate open until the DB suites pass)
- [x] Admin two-factor, nonce CSP, file uploads (API), queued email, push, account deletion, retention, safeguarding cases, job queue, migrations, monitoring, backups runbook, CI and dependency audits
- [x] i18n foundation in `packages/shared`; motion foundation
- [ ] Integration + E2E suites green on the Atlas test cluster

## Next (from the approved five-phase plan)
Phase 2 nationwide expansion → Phase 3 multi-country → Phase 4 funding and collaboration → Phase 5 partnerships and impact. Details and gates: the "YSB Ecosystem Platform — Audit & Implementation Plan" doc.

## Earlier backlog
1. ~~File uploads~~ (API done in Phase 1; screens in Phases 2 and 4).
2. Admin UI for nomination status and jury scoring (the API exists; the current screens only display them).
3. ~~2FA for admin roles; Content-Security-Policy with nonces.~~ Done in Phase 1.
4. Email provider in production (Resend key + verified domain); digest emails driven by the `emailNotif` setting.
5. Expo push notifications; mobile business-creation form; device QA.
6. Move directories from the full catalog payload to the paginated endpoints once data grows past a few thousand records.
7. Full upazila dataset; full Bangla translation; bilingual CMS fields.
8. ~~CI, dependency audit, backups and monitoring.~~ Done in Phase 1 (Playwright in CI still to add).
9. Licensed photography, real organisational content and legal review of policies.
