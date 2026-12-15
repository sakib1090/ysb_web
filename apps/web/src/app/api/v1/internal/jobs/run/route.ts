import { timingSafeEqual } from "node:crypto";
import { runDueJobs } from "@ysb/core/jobs/queue";

/**
 * Job runner for hosts without a long-running worker (Vercel Cron: GET with `Authorization: Bearer $CRON_SECRET`).
 * Not a public endpoint: without CRON_SECRET configured it always answers 404.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorised(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

async function handle(req: Request) {
  if (!authorised(req)) return Response.json({ ok: false, error: { code: "not_found", message: "Not found." } }, { status: 404 });
  try {
    const r = await runDueJobs({ limit: 100, budgetMs: 50_000 });
    return Response.json({ ok: true, data: r }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[jobs] cron run failed", e);
    return Response.json({ ok: false, error: { code: "internal", message: "Job run failed." } }, { status: 500 });
  }
}
export const GET = handle;
export const POST = handle;
