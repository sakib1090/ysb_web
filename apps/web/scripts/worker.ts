/**
 * Background worker for VPS/Docker deployments: `npm run worker` (run one instance next to `npm start`).
 * Processes due jobs every few seconds and keeps recurring jobs (retention, safeguarding SLA) scheduled.
 * On Vercel use the cron endpoint instead (see docs/DEPLOYMENT.md).
 */
import { closeDb } from "../../../packages/core/src/db/client";
import { runDueJobs } from "../../../packages/core/src/jobs/queue";

const INTERVAL_MS = Number(process.env.WORKER_INTERVAL_MS ?? 5000);
let stopping = false;

async function loop() {
  console.log(`[worker] started (every ${INTERVAL_MS} ms)`);
  while (!stopping) {
    try {
      const r = await runDueJobs({ limit: 100, budgetMs: 30_000 });
      if (r.done || r.failed) console.log(`[worker] done=${r.done} failed=${r.failed} in ${r.ms} ms`);
    } catch (e) {
      console.error("[worker] run failed", e);
    }
    await new Promise((res) => setTimeout(res, INTERVAL_MS));
  }
  await closeDb();
  console.log("[worker] stopped");
}

for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => (stopping = true));
void loop();
