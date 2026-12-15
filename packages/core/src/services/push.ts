import "server-only";
import { ObjectId } from "mongodb";
import type { NotificationItem } from "@ysb/shared";
import { cols } from "../db/collections";
import type { Viewer } from "../auth/session";
import { badRequest } from "../http";
import { isProduction } from "../env";

/**
 * Expo push notifications. Payloads carry a generic title per notification kind and a deep link only —
 * never names, messages or other personal data, because push text appears on lock screens
 * (including the phones of members under 18).
 */
const EXPO_TOKEN = /^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{10,}\]$/;

export const PUSH_TITLES: Record<NotificationItem["kind"], string> = {
  connection: "New networking activity",
  event: "Event update",
  mentorship: "Mentorship update",
  award: "Awards update",
  opportunity: "New opportunity",
  verification: "Verification update",
  campus: "Campus club update",
  announcement: "News from YSB",
} as Record<NotificationItem["kind"], string>;

export async function registerPushToken(v: Viewer, input: { token: string; platform: "ios" | "android" | "web" }) {
  if (!EXPO_TOKEN.test(input.token)) throw badRequest("That is not a valid Expo push token.");
  const { pushTokens } = await cols();
  const now = new Date();
  // A token belongs to one device; if another account used this device before, the token moves to this account.
  await pushTokens.updateOne(
    { token: input.token },
    { $set: { userId: v.user._id, platform: input.platform, lastSeenAt: now }, $setOnInsert: { _id: new ObjectId(), token: input.token, createdAt: now } },
    { upsert: true },
  );
  return { registered: true };
}

export async function removePushToken(v: Viewer, token: string) {
  const { pushTokens } = await cols();
  await pushTokens.deleteOne({ token, userId: v.user._id });
  return { removed: true };
}

export const pushEnabled = () => process.env.PUSH_ENABLED === "true" || (isProduction() && process.env.PUSH_ENABLED !== "false");

type Ticket = { status: "ok" | "error"; details?: { error?: string } };

/** Send one notification to every device of a user. Called from the `push.send` job. */
export async function sendPush(userId: ObjectId, msg: { kind: NotificationItem["kind"]; href?: string }) {
  const { pushTokens } = await cols();
  const tokens = await pushTokens.find({ userId }).toArray();
  if (!tokens.length) return { sent: 0 };
  const title = PUSH_TITLES[msg.kind] ?? "YSB";
  const messages = tokens.map((t) => ({ to: t.token, title, body: "Open YSB to see the details.", sound: "default", data: { href: msg.href ?? "/notifications" } }));
  if (!pushEnabled()) {
    console.info(`[push:dev] ${messages.length} message(s) to user ${userId.toHexString()}: ${title}`);
    return { sent: 0 };
  }
  const res = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(process.env.EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` } : {}),
    },
    body: JSON.stringify(messages),
  });
  if (!res.ok) throw new Error(`Expo push failed with HTTP ${res.status}`);
  const out = (await res.json()) as { data?: Ticket[] };
  const tickets = out.data ?? [];
  // Remove tokens for uninstalled apps so we stop sending to them.
  const dead = tokens.filter((_, i) => tickets[i]?.details?.error === "DeviceNotRegistered").map((t) => t._id);
  if (dead.length) await pushTokens.deleteMany({ _id: { $in: dead } });
  return { sent: tickets.filter((t) => t.status === "ok").length };
}
