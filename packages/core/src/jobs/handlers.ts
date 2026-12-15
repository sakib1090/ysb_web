import "server-only";
import { ObjectId } from "mongodb";
import type { NotificationItem } from "@ysb/shared";
import type { JobKind } from "../db/types";
import type { JobHandler } from "./queue";

/** One handler per job kind. Handlers throw to have the job retried with backoff. */
export const HANDLERS: Record<JobKind, JobHandler> = {
  "email.send": async (p) => {
    const { sendMail } = await import("../services/email");
    const r = await sendMail({ to: String(p.to), subject: String(p.subject), text: String(p.text ?? "") });
    // Without a Resend key (development) the message is logged and counts as handled.
    if (!r.delivered && process.env.RESEND_API_KEY) throw new Error("Email delivery failed");
  },
  "push.send": async (p) => {
    const { sendPush } = await import("../services/push");
    await sendPush(new ObjectId(String(p.userId)), { kind: p.kind as NotificationItem["kind"], href: p.href ? String(p.href) : undefined });
  },
  "account.delete": async (p) => {
    const { executeDeletion } = await import("../services/account");
    await executeDeletion(String(p.requestId));
  },
  "retention.sweep": async () => {
    const { sweep } = await import("../services/retention");
    await sweep();
  },
  "announcement.notify": async (p) => {
    const { notifyAnnouncement } = await import("../services/cms-modules");
    await notifyAnnouncement(String(p.announcementId));
  },
  "cms.publish_scheduled": async () => {
    const { publishDue } = await import("../services/cms");
    await publishDue();
  },
  "safeguarding.sla": async () => {
    const { checkSla } = await import("../services/safeguarding");
    await checkSla();
  },
};
