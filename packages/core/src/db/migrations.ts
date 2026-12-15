import "server-only";
import type { Db } from "mongodb";
import { C } from "./collections";
import { ensureSchema } from "./schema";

/**
 * Numbered, idempotent data migrations. Rules (docs/DATABASE.md → Migrations):
 * - additive only: never remove or rename a field that a released client reads;
 * - each `up` must be safe to run twice and must support `dryRun` (count, don't write);
 * - applied ids are recorded in the `migrations` collection and never re-run.
 */
export type MigrationCtx = { dryRun: boolean; log: (m: string) => void };
export type Migration = { id: string; description: string; up: (db: Db, ctx: MigrationCtx) => Promise<number> };

export const MIGRATIONS: Migration[] = [
  {
    id: "0001_schema_phase1",
    description: "Create Phase 1 collections (jobs, files, push tokens, deletion requests, safeguarding cases) with validators and indexes",
    async up(db, { dryRun, log }) {
      if (dryRun) return 0;
      await ensureSchema(db, log);
      return 0;
    },
  },
  {
    id: "0002_users_timezone",
    description: "Backfill users.timezone = Asia/Dhaka for existing (Bangladesh) members",
    async up(db, { dryRun }) {
      const filter = { timezone: { $exists: false } };
      if (dryRun) return db.collection(C.users).countDocuments(filter);
      const r = await db.collection(C.users).updateMany(filter, { $set: { timezone: "Asia/Dhaka" } });
      return r.modifiedCount;
    },
  },
  {
    id: "0003_safeguarding_cases_backfill",
    description: "Open a safeguarding case for every open safeguarding report that has none",
    async up(db, { dryRun }) {
      const reports = await db.collection(C.reports).find({ safeguarding: true, status: "Open" }).toArray();
      const existing = new Set((await db.collection(C.safeguardingCases).find({}, { projection: { reportId: 1 } }).toArray()).map((c) => String(c.reportId)));
      const missing = reports.filter((r) => !existing.has(String(r._id)));
      if (dryRun || !missing.length) return missing.length;
      const now = new Date();
      await db.collection(C.safeguardingCases).insertMany(
        missing.map((r) => ({
          reportId: r._id,
          subject: r.subject,
          subjectType: r.subjectType,
          subjectId: r.subjectId,
          summary: String(r.detail ?? r.reason ?? "").slice(0, 2000),
          status: "open",
          assigneeId: null,
          openedAt: r.createdAt ?? now,
          dueAt: new Date((r.createdAt ?? now).getTime() + 24 * 3600_000),
          breachAlertedAt: null,
          timeline: [{ at: now, actorId: null, action: "Case opened by migration from an existing safeguarding report" }],
        })),
      );
      return missing.length;
    },
  },
  {
    id: "0004_cms",
    description: "Create CMS collections and insert the starting website content (pages, menus, programmes, policies, website settings) where missing",
    async up(db, { dryRun, log }) {
      if (!dryRun) await ensureSchema(db, log);
      const { ensureCmsDefaults } = await import("../cms/defaults");
      return ensureCmsDefaults(db, { dryRun });
    },
  },
  {
    id: "0005_articles_workflow",
    description: "Mark existing news and stories with their workflow state (published or draft)",
    async up(db, { dryRun }) {
      let changed = 0;
      for (const name of [C.news, C.stories]) {
        const coll = db.collection(name);
        const pub = { workflow: { $exists: false }, publish: "Published" };
        const other = { workflow: { $exists: false }, publish: { $ne: "Published" }, submittedBy: { $in: [null, undefined] } };
        if (dryRun) changed += (await coll.countDocuments(pub)) + (await coll.countDocuments(other));
        else {
          changed += (await coll.updateMany(pub, [{ $set: { workflow: "published", publishedAt: "$updatedAt", version: 1 } }])).modifiedCount;
          changed += (await coll.updateMany(other, { $set: { workflow: "draft", version: 0 } })).modifiedCount;
        }
      }
      return changed;
    },
  },
];

export async function migrationStatus(db: Db) {
  const applied = new Map((await db.collection<{ _id: string; appliedAt: Date }>(C.migrations).find({}).toArray()).map((m) => [m._id, m.appliedAt]));
  return MIGRATIONS.map((m) => ({ id: m.id, description: m.description, appliedAt: applied.get(m.id) ?? null }));
}

/** Run pending migrations in order. With `dryRun`, reports what each would change and writes nothing. */
export async function migrate(db: Db, { dryRun = false, log = () => {} }: Partial<MigrationCtx> = {}) {
  const status = await migrationStatus(db);
  const pending = MIGRATIONS.filter((m) => !status.find((s) => s.id === m.id)?.appliedAt);
  const results: { id: string; changed: number; dryRun: boolean }[] = [];
  for (const m of pending) {
    const t0 = Date.now();
    const changed = await m.up(db, { dryRun, log });
    results.push({ id: m.id, changed, dryRun });
    log(`${dryRun ? "[dry run] " : ""}${m.id}: ${changed} document(s) ${dryRun ? "would change" : "changed"}`);
    if (!dryRun) {
      await db.collection<{ _id: string }>(C.migrations).insertOne({ _id: m.id, description: m.description, appliedAt: new Date(), changed, durationMs: Date.now() - t0 } as never);
    }
  }
  if (!pending.length) log("no pending migrations");
  return results;
}
