/**
 * Database CLI.
 *   npm run db:setup         create collections, validators and indexes (safe to re-run)
 *   npm run db:seed          load demo data into an EMPTY database (development/staging only)
 *   npm run db:seed -- --reset   wipe ALL YSB collections, then seed (refused in production)
 *   npm run db:drop-demo     delete every document marked isDemo (keeps real member data)
 *   npm run db:migrate       apply pending migrations (add -- --dry-run to only report what would change)
 *   npm run db:status        list migrations and when each was applied
 */
import { getDb, closeDb } from "../../../packages/core/src/db/client";
import { ensureSchema } from "../../../packages/core/src/db/schema";
import { dropDemoData, resetDatabase, seed } from "../../../packages/core/src/db/seed";
import { isProduction } from "../../../packages/core/src/env";
import { migrate, migrationStatus } from "../../../packages/core/src/db/migrations";

async function main() {
  const [cmd, ...flags] = process.argv.slice(2);
  process.env.YSB_SKIP_INDEX_SYNC = "1";
  const db = await getDb();
  const log = (m: string) => console.log(`  · ${m}`);
  const prod = isProduction();
  if (cmd === "setup") {
    await ensureSchema(db, log);
  } else if (cmd === "seed") {
    // Demo data must never reach production (APP_ENV=production, or NODE_ENV=production without APP_ENV).
    if (prod) throw new Error("Refusing to seed demo data in production. Set APP_ENV=staging for a staging server.");
    if (flags.includes("--reset")) {
      if (prod) throw new Error("Refusing to reset a production database.");
      await resetDatabase(db);
      log("wiped all YSB collections");
    }
    const password = process.env.SEED_DEMO_PASSWORD ?? "demo1234";
    const r = await seed(db, { password, log });
    console.log(`\nSeeded ${r.users} users. Demo logins (password from SEED_DEMO_PASSWORD, default demo1234):\n  ${r.personas.join("\n  ")}`);
  } else if (cmd === "migrate") {
    await migrate(db, { dryRun: flags.includes("--dry-run"), log });
  } else if (cmd === "status") {
    for (const m of await migrationStatus(db)) console.log(`  ${m.appliedAt ? "✔" : "·"} ${m.id}  ${m.appliedAt ? m.appliedAt.toISOString() : "pending"}  ${m.description}`);
  } else if (cmd === "drop-demo") {
    if (prod) throw new Error("Use a reviewed migration to change production data.");
    await dropDemoData(db);
    log("removed all isDemo documents");
  } else {
    console.log("Usage: tsx scripts/db.ts <setup|seed|migrate|status|drop-demo> [--reset] [--dry-run]");
    process.exitCode = 1;
  }
  await closeDb();
}
main().catch(async (e) => {
  console.error(e instanceof Error ? e.message : e);
  await closeDb();
  process.exit(1);
});
