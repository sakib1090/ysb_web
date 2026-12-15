import "server-only";
import { ObjectId, type ClientSession } from "mongodb";
import type { NotificationItem } from "@ysb/shared";
import { cols } from "../db/collections";
import type { Viewer } from "../auth/session";

/** Append-only audit entry. There is deliberately no update/delete function for audit logs. */
export async function audit(
  viewer: Viewer | null,
  action: string,
  target: string,
  extra: { targetType?: string; targetId?: string; meta?: Record<string, unknown>; ip?: string } = {},
  session?: ClientSession,
) {
  const { audit } = await cols();
  await audit.insertOne(
    { _id: new ObjectId(), at: new Date(), actorId: viewer?.user._id ?? null, actor: viewer?.user.name ?? "System", action, target: target.slice(0, 300), ...extra },
    { session },
  );
}

export async function notify(
  userId: ObjectId | null | undefined,
  n: { kind: NotificationItem["kind"]; title: string; body: string; href?: string },
  session?: ClientSession,
) {
  if (!userId) return;
  const { notifications, users } = await cols();
  // Respect opt-outs for non-safety kinds. Verification/campus notices are always delivered.
  if (["connection", "event", "mentorship", "award", "opportunity", "announcement"].includes(n.kind)) {
    const u = await users.findOne({ _id: userId }, { projection: { notifPrefs: 1 }, session });
    if (u?.notifPrefs && u.notifPrefs[n.kind] === false) return;
  }
  await notifications.insertOne({ _id: new ObjectId(), userId, ...n, readAt: null, createdAt: new Date() }, { session });
  // Mirror to the member's phones when they have the app installed (generic text only; see services/push.ts).
  const { pushTokens } = await cols();
  if (await pushTokens.findOne({ userId }, { projection: { _id: 1 }, session })) {
    const { enqueue } = await import("../jobs/queue");
    await enqueue("push.send", { userId: userId.toHexString(), kind: n.kind, href: n.href });
  }
}

export const SETTINGS_DEFAULTS = {
  publicReg: true,
  schools: true,
  investorVis: true,
  messaging: false,
  emailNotif: false,
  twoFA: true,
} as const;
export type PlatformSettings = { [K in keyof typeof SETTINGS_DEFAULTS]: boolean };

export async function getSettings(): Promise<PlatformSettings> {
  const { settings } = await cols();
  const rows = await settings.find({}).toArray();
  const out: Record<string, boolean> = { ...SETTINGS_DEFAULTS };
  for (const r of rows) if (r._id in SETTINGS_DEFAULTS && typeof r.value === "boolean") out[r._id] = r.value;
  return out as PlatformSettings;
}

export const today = () => new Date().toISOString().slice(0, 10);
export const monthKey = (d = new Date()) => d.toISOString().slice(0, 7);

/**
 * Cross-app cache version. The website and the Admin Panel run as separate processes, so an in-memory cache in
 * one can't be cleared by the other. Every write that changes public data bumps this counter in MongoDB; the
 * website compares it (checked at most every 2 seconds) before using its catalog and page caches.
 */
const vg = globalThis as unknown as { __ysbContentVersion?: { at: number; value: Promise<number> } };
export async function bumpContentVersion() {
  const { settings } = await cols();
  await settings.updateOne({ _id: "content_version" }, { $inc: { value: 1 } as never, $set: { updatedAt: new Date(), updatedBy: null } }, { upsert: true });
  vg.__ysbContentVersion = undefined;
}
export function contentVersion(): Promise<number> {
  const hit = vg.__ysbContentVersion;
  if (hit && Date.now() - hit.at < 2000) return hit.value;
  const value = cols()
    .then(({ settings }) => settings.findOne({ _id: "content_version" }))
    .then((d) => (typeof d?.value === "number" ? d.value : 0))
    .catch(() => 0);
  vg.__ysbContentVersion = { at: Date.now(), value };
  return value;
}
