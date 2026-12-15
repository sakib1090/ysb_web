import { getDb } from "@ysb/core/db/client";

export async function GET() {
  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    return Response.json({ ok: true, data: { db: "up" } }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false, error: { code: "database_unavailable", message: "Database unreachable" } }, { status: 503 });
  }
}
