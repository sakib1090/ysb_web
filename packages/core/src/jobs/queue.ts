import "server-only";
import { ObjectId } from "mongodb";
import { cols } from "../db/collections";
import type { JobDoc, JobKind } from "../db/types";
import { appEnv } from "../env";
import { captureException } from "../monitoring";

/**
 * MongoDB-backed job queue for work that must not run inside a request: email, push, account deletion,
 * retention sweeps and safeguarding SLA checks.
 *
 * Runners: `npm run worker` (long-running process, VPS/Docker) or the cron endpoint
 * `/api/v1/internal/jobs/run/` (Vercel Cron, authenticated with CRON_SECRET). Both call `runDueJobs()`.
 * In development and tests (`JOBS_MODE=inline`, the default outside staging/production) jobs run
 * immediately inside `enqueue()` so flows stay testable without a worker.
 */
export type JobHandler = (payload: Record<string, unknown>, job: JobDoc) => Promise<void>;

export function jobsMode(): "inline" | "queue" {
  const m = process.env.JOBS_MODE;
  if (m === "inline" || m === "queue") return m;
  const env = appEnv();
  return env === "production" || env === "staging" ? "queue" : "inline";
}

const LOCK_MS = 5 * 60_000;
const backoffMs = (attempts: number) => Math.min(60, 2 ** attempts) * 60_000; // 2, 4, 8 … 60 minutes

/** Recurring maintenance jobs: re-enqueued after each run. */
export const RECURRING: Partial<Record<JobKind, number>> = {
  "retention.sweep": 24 * 3600_000,
  "safeguarding.sla": 15 * 60_000,
  "cms.publish_scheduled": 60_000,
};

/** Fields removed from a job's payload once it has finished (links with one-time tokens, message bodies). */
const REDACT_ON_FINISH: Partial<Record<JobKind, string[]>> = { "email.send": ["text"], "push.send": ["body"] };

export async function enqueue(kind: JobKind, payload: Record<string, unknown>, opts: { runAt?: Date; dedupeKey?: string; maxAttempts?: number } = {}) {
  const { jobs } = await cols();
  const now = new Date();
  const doc: JobDoc = {
    _id: new ObjectId(),
    kind,
    payload,
    status: "queued",
    runAt: opts.runAt ?? now,
    attempts: 0,
    maxAttempts: opts.maxAttempts ?? 5,
    lockedUntil: null,
    dedupeKey: opts.dedupeKey,
    createdAt: now,
    finishedAt: null,
  };
  try {
    await jobs.insertOne(doc);
  } catch (e) {
    if ((e as { code?: number }).code === 11000) return null; // an identical job is already pending
    throw e;
  }
  if (jobsMode() === "inline" && doc.runAt <= now) {
    const claimed = await jobs.findOneAndUpdate({ _id: doc._id, status: "queued" }, { $set: { status: "running", lockedUntil: new Date(Date.now() + LOCK_MS) }, $inc: { attempts: 1 } }, { returnDocument: "after" });
    if (claimed) await runJob(claimed);
  }
  return doc._id;
}

async function claimNext(): Promise<JobDoc | null> {
  const { jobs } = await cols();
  const now = new Date();
  return jobs.findOneAndUpdate(
    { $or: [{ status: "queued", runAt: { $lte: now } }, { status: "running", lockedUntil: { $lt: now } }] },
    { $set: { status: "running", lockedUntil: new Date(now.getTime() + LOCK_MS) }, $inc: { attempts: 1 } },
    { sort: { runAt: 1 }, returnDocument: "after" },
  );
}

export async function runJob(job: JobDoc) {
  const { jobs } = await cols();
  const { HANDLERS } = await import("./handlers");
  const handler = HANDLERS[job.kind];
  try {
    if (!handler) throw new Error(`No handler for job kind ${job.kind}`);
    await handler(job.payload, job);
    const unset = Object.fromEntries((REDACT_ON_FINISH[job.kind] ?? []).map((k) => [`payload.${k}`, "" as const]));
    await jobs.updateOne({ _id: job._id }, { $set: { status: "done", finishedAt: new Date(), lockedUntil: null }, ...(Object.keys(unset).length ? { $unset: unset } : {}) });
    const every = RECURRING[job.kind];
    if (every) await enqueue(job.kind, {}, { runAt: new Date(Date.now() + every), dedupeKey: `recurring:${job.kind}` });
    return { ok: true as const };
  } catch (e) {
    const message = (e instanceof Error ? e.message : String(e)).slice(0, 1000);
    const final = job.attempts >= job.maxAttempts;
    await jobs.updateOne(
      { _id: job._id },
      final
        ? { $set: { status: "failed", lastError: message, finishedAt: new Date(), lockedUntil: null } }
        : { $set: { status: "queued", lastError: message, runAt: new Date(Date.now() + backoffMs(job.attempts)), lockedUntil: null } },
    );
    console.error(`[jobs] ${job.kind} ${job._id} attempt ${job.attempts} failed${final ? " permanently" : ""}: ${message}`);
    if (final) captureException(e, { source: "job", route: job.kind, extra: { jobId: job._id.toHexString(), attempts: job.attempts } });
    return { ok: false as const, error: message };
  }
}

/** Make sure each recurring job has one pending run. */
export async function ensureRecurring() {
  for (const kind of Object.keys(RECURRING) as JobKind[]) {
    const { jobs } = await cols();
    const pending = await jobs.countDocuments({ kind, status: { $in: ["queued", "running"] } });
    if (!pending) await enqueue(kind, {}, { dedupeKey: `recurring:${kind}`, runAt: new Date() });
  }
}

/** Process due jobs until none are left, `limit` is reached or the time budget is spent. */
export async function runDueJobs({ limit = 50, budgetMs = 25_000 } = {}) {
  const t0 = Date.now();
  let done = 0;
  let failed = 0;
  await ensureRecurring();
  while (done + failed < limit && Date.now() - t0 < budgetMs) {
    const job = await claimNext();
    if (!job) break;
    const r = await runJob(job);
    if (r.ok) done++;
    else failed++;
  }
  return { done, failed, ms: Date.now() - t0 };
}

export async function queueStats() {
  const { jobs } = await cols();
  const rows = await jobs.aggregate<{ _id: string; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]).toArray();
  const oldestQueued = await jobs.findOne({ status: "queued", runAt: { $lte: new Date() } }, { sort: { runAt: 1 }, projection: { runAt: 1 } });
  return { ...Object.fromEntries(rows.map((r) => [r._id, r.n])), oldestDueAt: oldestQueued?.runAt ?? null };
}
