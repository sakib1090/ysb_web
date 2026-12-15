# Database (MongoDB)

- **Engine:** MongoDB 7+/Atlas, accessed with the official MongoDB Node.js driver (`mongodb` v7) from `apps/web` and `apps/admin` (through `packages/core`).
- **Why not Prisma:** Prisma ORM 7 (the version the prototype was configured for) ships without a MongoDB connector, and Prisma 6.19 is the last Prisma line that supports MongoDB. The driver gives full access to MongoDB features (atomic conditional updates, partial unique indexes, TTL indexes, `$jsonSchema` validators) without a dead-end ORM version. The former PostgreSQL schema is archived in `docs/archive/postgres-prisma/`.
- **Code:** `packages/core/src/db/` (shared by apps/web and apps/admin) — `client.ts` (connection), `collections.ts` (typed collection map), `types.ts` (document types), `schema.ts` (validators + indexes), `seed.ts` (demo data).
- **Identifiers:** every document uses an ObjectId `_id`; the API exposes it as a 24-char hex `id`. Seeded documents also keep their prototype id in `legacyId` and are marked `isDemo: true`.
- **Validation:** request bodies are validated by strict Zod schemas; key collections additionally have `$jsonSchema` validators (`validationLevel: moderate`, `validationAction: error`) as a second line of defence.
- **Transactions:** the driver helper `withTransaction()` is available (requires a replica set — every Atlas cluster is one). Critical concurrent operations are written as single atomic updates instead (e.g. claiming an event seat is one conditional `findOneAndUpdate` on a counter), so they are safe even on a standalone server.
- **Setup:** `npm run db:setup` creates collections, validators and indexes (idempotent; also applied lazily once per server process). `collMod` on existing collections needs the `dbAdmin` role; without it the validators set at creation time are kept and a warning is logged.

## Collections

| Collection | Purpose | Key fields | Indexes |
|---|---|---|---|
| `users` | Accounts, roles, privacy, preferences | `email` (lower-case), `passwordHash` (argon2id), `totp` (encrypted secret, recovery-code hashes, last step), `timezone`, `deletionScheduledFor`, `dateOfBirth`, `isMinor`, `guardianEmail`, `guardianConsentAt`, `emailVerifiedAt`, `status`, `roles[]`, `scopes[{role,scopeType,scopeId}]`, `founderProfileId`, `mentorProfileId`, `clubId`, `privacy`, `notifPrefs`, `locale`, `memberProfile` | `email` unique · `roles+status` · `districtId` · text(name,email) · `createdAt` |
| `sessions` | Login sessions (web cookie + mobile bearer) | `tokenHash` (SHA-256), `userId`, `client`, `activeRole`, `expiresAt`, `mfaAt` (last two-factor check) | `tokenHash` unique · `userId` · **TTL** on `expiresAt` |
| `auth_tokens` | Email verification, password reset, guardian consent | `tokenHash`, `kind`, `userId`, `expiresAt`, `usedAt` (single use) | `tokenHash` unique · `userId+kind` · **TTL** |
| `founder_profiles` | Founder directory profiles (1 per user) | `userId`, `slug`, headline, bio, skills, interests, `verification`, `joined` | `slug` unique · `userId` unique · `districtId+founderType+verification` · `joined` · weighted text |
| `businesses` | Ventures (many founders ↔ many businesses) | `founderIds[]` (founder_profiles), `ownerUserId`, category, stage, model, `team[]`, `products[]`, `verification`, `featured`, `deletedAt` | `slug` unique · `founderIds` · `category+stage+districtId` · `verification` · `featured+createdAt` · weighted text |
| `mentor_profiles` | Mentors | `userId`, `slug`, expertise, topics, `availability`, `preferredStages`, `sessionsBase`, `verification` | `slug` unique · `userId` unique · `availability+expertise` · text |
| `institutions` | Schools, colleges, universities | `type`, `districtId`, `clubStatus`, `verification` | `slug` unique · `districtId+type` · text |
| `campus_clubs` | Approved clubs | `institutionId`, executives, faculty advisor, `membersBase`, `marketsHeld`, `status` | `slug` unique · `institutionId` |
| `club_members` | Club membership & approvals | `clubId`, `userId?`, `status` (Pending/Active/Alumni), `role` | `clubId+status` · `clubId+userId` unique (partial) |
| `market_stalls` | Monthly Startup Market stalls | `clubId`, `period` (YYYY-MM), `status`, `sales`, `isWinner` | `clubId+period+status` |
| `activity_reports` | Club → coordinator reports | `clubId`, `districtId`, `status` (Draft/Submitted/Reviewed), `reviewedBy` | `clubId+created` · `districtId+status` |
| `campus_applications` | Club applications | institution, type, district, `minorsInvolved`, `institutionalApproval`, `safeguardingConfirmed`, `status`, `submittedBy` | `status+districtId` · `created` |
| `committee_change_requests` | Proposed executive changes | `clubId`, `requestedBy`, `status` | `clubId+status` |
| `startup_ideas` | Private idea notebook | `userId`, title, problem, stage | `userId+created` |
| `events` | Events | `slug`, type, date, capacity, `registeredBase`, **`liveRegistered`** (atomic seat counter), `status` (Draft/Published/Unpublished) | `slug` unique · `date+type` · `status+date` · text |
| `event_registrations` | Registrations, tickets, attendance | `eventId`, `userId`, `status` (Registered/Waitlisted/Cancelled), `ticketCode` (QR), `guardianConsent`, `attendedAt`, `checkedInBy` | `eventId+userId` unique · `ticketCode` unique · `userId+status` · `eventId+status` |
| `opportunities` | Grants, accelerators, jobs… | type, deadline, `status`, `publish` | `slug` unique · `type+deadline` · text |
| `opportunity_tracking` | Saved / applied per member | `userId`, `opportunityId`, `saved`, `appStatus` | `userId+opportunityId` unique |
| `learning_resources` | Learning Hub | topic, format, level, `lessons`, `body`, `publish` | `slug` unique · `topic+format+level` · text |
| `course_progress` | Lesson completion | `userId`, `resourceSlug`, `completed[]`, `completedAt` | `userId+resourceSlug` unique |
| `stories` | Founder stories (+ community submissions) | `body[]`, `founderId?`, `businessId?`, `publish`, `submittedBy`, SEO fields | `slug` unique · `publish+date` |
| `news_articles` | News | `publish` | `slug` unique · `publish+date` |
| `cms_pages` | Pages & policies managed in the CMS | `key`, `body`, `publish` | `key` unique |
| `award_editions` | Award edition + timeline | `year`, `status`, `timeline[]`, `resultsLocked` | `year` unique |
| `award_categories` | Categories & criteria | `key`, `editionYear`, `criteria[]` | `key` unique · `editionYear+order` |
| `award_nominations` | Nominations | `categoryKey`, `businessId`, `founderId`, `nominatorUserId`, `statement`, `coi`, `status` | **one active nomination per business per category** (partial unique) · `status` · `nominatorUserId` |
| `jury_members` | Jury | `userId?`, expertise, COI, pre-platform counts | `userId` |
| `jury_assignments` | Assignments + evaluations | `juryId`, `nominationId`, `scores`, `submittedAt` (locks), `supersedesId` + `correctionReason` (corrections never edit the original) | `juryId+nominationId` · `nominationId` |
| `award_winners` | Hall of Fame | `year`, `category`, `founderId`, `businessId` | `year` |
| `mentorship_requests` | Requests & sessions | `mentorId`, `menteeUserId`, `topic`, `message`, `status`, `slot`, `feedback` | `mentorId+status` · `menteeUserId+created` |
| `connections` | Connection requests | `requesterId`, `addresseeId` (users), `status`, `note`, `respondedAt` | `requesterId+addresseeId` unique · `addresseeId+status` |
| `follows` | Following | `followerId`, `followeeId` | unique pair · `followeeId` |
| `saved_profiles` | Saved founders | `userId`, `founderId` | unique pair |
| `collaboration_requests` | Collaboration requests | `fromId`, `toId`, `kind`, `message`, `status` | `toId+status` |
| `intro_requests` | Investor introduction requests | `investorId`, `businessId`, `note`, `status` | `businessId+status` |
| `user_reports` | Moderation queue | subject, reason, `safeguarding`, `status`, `resolvedBy` | `status+safeguarding+createdAt` |
| `notifications` | In-app notifications | `userId`, `kind`, `title`, `body`, `href`, `readAt` | `userId+createdAt` · `userId+readAt` |
| `audit_logs` | **Append-only** admin audit log | `at`, `actorId`, `actor`, `action`, `target`, `targetType`, `targetId`, `meta` | `at` · `targetType+targetId` · `actorId+at` |
| `platform_settings` | Feature switches | `_id` = key, `value`, `updatedBy` | — |
| `verification_decisions` | Verification history | `subjectType`, `subjectId`, `status`, `note`, `reviewerId` | `subjectType+subjectId+at` |
| `profile_views` | Monthly founder profile views | `founderId`, `month`, `count` | `founderId+month` unique |
| `rate_limits` | Rate-limit windows | `_id` = key:window, `count` | **TTL** on `expiresAt` |
| `contact_messages` | Contact form | name, email, topic, message, `status` | `status+createdAt` |
| `newsletter_subscribers` | Monthly digest | `email` | `email` unique |
| `migrations` | Applied data migrations | `_id` = migration id, `appliedAt`, `changed`, `durationMs` | — |
| `jobs` | Background job queue | `kind`, `payload`, `status` (queued/running/done/failed), `runAt`, `attempts`, `lockedUntil`, `dedupeKey` | `status+runAt` · one pending job per `dedupeKey` (partial unique) · **TTL** 30 days on `finishedAt` |
| `files` | Upload records (bytes live in R2/S3) | `ownerId`, `purpose`, `subjectId`, `storageKey`, `declaredType`, `detectedType`, `size`, `visibility`, `status` | `ownerId+purpose+createdAt` · `storageKey` unique · `subjectId` · `status+createdAt` |
| `push_tokens` | Expo push tokens per phone | `userId`, `token`, `platform` | `token` unique · `userId` |
| `deletion_requests` | Self-service account deletion | `userId`, `requestedAt`, `executeAt`, `status` | one scheduled request per user (partial unique) · `status+executeAt` |
| `safeguarding_cases` | Escalated safeguarding reports | `reportId`, `status`, `assigneeId`, `openedAt`, `dueAt` (24 h), `breachAlertedAt`, `timeline[]` | `status+dueAt` · `reportId` unique |

Geography (8 divisions, 64 districts, sample upazilas) remains static reference data in `packages/shared/src/geo.ts`; documents store district ids from that list and validators reject unknown districts.

### Website CMS collections (migration `0004_cms`)

| Collection | Purpose | Key fields | Indexes |
|---|---|---|---|
| `site_pages` | Pages built from sections | `slug`, `system` (built-in), `template`, live `title`/`sections`/`seo`, `draft` (pending edits), `workflow`, `reviewNote`, `scheduledAt`, `publishedAt`, `version` | `system+slug` unique · `workflow+scheduledAt` |
| `revisions` | Versions of pages, articles, policies, blocks | `entityType`, `entityId`, `version`, `title`, `snapshot`, `reason`, `byName`, `at` | `entityType+entityId+version(desc)` |
| `content_blocks` | Reusable sections | `name`, `section` | `name` |
| `site_navigation` | Header and footer menus | `_id` = `header` / `footer`, `items[]` | — |
| `media` | Media library | `fileId` (→ `files`), `kind`, `name`, `alt`, `caption`, `category`, `width`, `height`, `uploadedBy`, `previousFileIds`, `deletedAt` | `deletedAt+createdAt` · `category` · `fileId` · text(name, alt, caption) |
| `faqs`, `testimonials`, `partners`, `team_members`, `programmes` | Collections shown by sections | item fields, `publish`, `order`; testimonials keep `consent { recorded, note, at, by }` | `publish+order` (team: `publish+group+order`; faqs also `category`) |
| `announcements` | Bar above the header | `text`, `text_bn`, `href`, `tone`, `publish`, `startsAt`, `endsAt`, `notifiedAt` | `publish+startsAt+endsAt` |
| `policies` | Versioned policies | `slug`, live `title`/`body`, `draft`, `version`, `effectiveDate`, `legalReviewed` | `slug` unique |

`news` and `stories` gained the same workflow fields (`workflow`, `draft`, `reviewRequestedBy`, `scheduledAt`, `version`) plus `bodyMd`, `coverMediaId`, `featured`, `canonical` and `noindex` (migration `0005_articles_workflow`). Website settings live in `platform_settings` under `website`, next to the `content_version` counter that tells both apps when cached content is stale. `sessions.client` now includes `admin`.

## Relationships

```
users 1─1 founder_profiles ─┐            businesses.founderIds[] ─► founder_profiles (many-to-many)
users 1─1 mentor_profiles   │            award_nominations ─► award_categories(key), businesses, founder_profiles
users *─1 campus_clubs ─► institutions   jury_assignments ─► jury_members, award_nominations
users ─ sessions, notifications, course_progress, opportunity_tracking, startup_ideas, event_registrations
connections / follows ─► users           mentorship_requests ─► mentor_profiles, users
club_members, market_stalls, activity_reports ─► campus_clubs
```

MongoDB has no foreign keys: references are ObjectIds checked in the service layer (e.g. a business can only be edited by one of its founders; a nomination must reference a business the nominator founded).

## Counters kept for continuity with the prototype

Some prototype figures (e.g. 912 summit registrations, 312 club members, mentor session totals, jury progress) pre-date online records. They are stored as `registeredBase`, `membersBase`, `sessionsBase`, `assignedBase/completedBase` on the seeded documents, and the live counts are added to them. New records start at 0, so production figures are entirely live.

## Append-only audit log

The application code only ever **inserts** into `audit_logs` (`lib/services/platform.ts → audit()`); no API updates or deletes audit entries. For defence in depth, give the application's database user a custom role that grants `update`/`remove` on every collection **except** `audit_logs` (MongoDB privileges are additive, so collections must be listed individually):

```js
// mongosh, connected as an admin, in the "ysb" database
const rw = ["find", "insert", "update", "remove", "createIndex", "createCollection"];
const names = db.getCollectionNames().filter((n) => n !== "audit_logs");
db.createRole({
  role: "ysbApp",
  privileges: [
    ...names.map((n) => ({ resource: { db: "ysb", collection: n }, actions: rw })),
    { resource: { db: "ysb", collection: "audit_logs" }, actions: ["find", "insert", "createIndex", "createCollection"] },
  ],
  roles: [],
});
```

Run `npm run db:setup` once with an admin user first so every collection exists, then switch the app to a user with this role.

## Migrations

Schema and data changes ship as numbered, idempotent migrations in `apps/web/src/lib/db/migrations.ts`:

```bash
npm run db:status                 # list migrations and when each ran
npm run db:migrate -- --dry-run   # count what each pending migration would change, write nothing
npm run db:migrate                # apply pending migrations in order; each is recorded in `migrations`
```

Rules: additive only (never remove or rename a field a released client reads); new fields stay optional in validators until their backfill has run; each migration must be safe to run twice; rehearse on a restored copy of production first (docs/OPERATIONS.md).

| Id | What it does |
|---|---|
| `0001_schema_phase1` | Creates the Phase 1 collections with validators and indexes |
| `0002_users_timezone` | Sets `timezone: "Asia/Dhaka"` on existing members |
| `0003_safeguarding_cases_backfill` | Opens a case for every open safeguarding report that has none |

## Removing demo data

Seed data is flagged `isDemo: true`. `npm run db:drop-demo` removes it without touching real member records. `npm run db:seed -- --reset` wipes and re-seeds. Both commands, and seeding itself, are refused when `APP_ENV=production` (or `NODE_ENV=production` without `APP_ENV`); demo logins are refused there too.
