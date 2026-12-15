import "server-only";
import { cols } from "../db/collections";
import { audit } from "./platform";
import { purgeFiles } from "./files";

/**
 * Data retention, run daily by the `retention.sweep` job. Periods follow the published Data Retention Policy
 * (/policies/data-retention) and can be shortened with environment variables.
 *
 * - Unfinished uploads: removed after 24 hours.
 * - Rejected uploads: storage object removed immediately, record kept as "deleted".
 * - Verification documents: removed 90 days after the final decision on their subject
 *   (365 days after upload when they are not linked to a subject).
 * - Read notifications: removed after 365 days.
 * Audit logs are kept (7 years by policy; they are never touched by this job).
 */
const DAY = 86400_000;
export const RETENTION = {
  pendingUploadHours: 24,
  verificationDocDays: Number(process.env.RETENTION_VERIFICATION_DOC_DAYS ?? 90),
  unlinkedVerificationDocDays: 365,
  readNotificationDays: Number(process.env.RETENTION_NOTIFICATION_DAYS ?? 365),
};

export async function sweep(now = new Date()) {
  const c = await cols();
  const pending = await purgeFiles({ status: "pending", createdAt: { $lt: new Date(now.getTime() - RETENTION.pendingUploadHours * 3600_000) } });
  const rejected = await purgeFiles({ status: "rejected" });

  // Verification documents whose subject received a final decision more than N days ago.
  const cutoff = new Date(now.getTime() - RETENTION.verificationDocDays * DAY);
  const docs = await c.files.find({ purpose: "verification_document", status: "ready", createdAt: { $lt: cutoff } }, { projection: { _id: 1, subjectId: 1, createdAt: 1 } }).toArray();
  const expired: typeof docs = [];
  for (const d of docs) {
    if (!d.subjectId) {
      if (d.createdAt < new Date(now.getTime() - RETENTION.unlinkedVerificationDocDays * DAY)) expired.push(d);
      continue;
    }
    const last = await c.verificationDecisions.find({ subjectId: d.subjectId }).sort({ at: -1 }).limit(1).next();
    if (last && ["verified", "rejected"].includes(last.status) && last.at < cutoff) expired.push(d);
  }
  const verificationDocs = expired.length ? await purgeFiles({ _id: { $in: expired.map((d) => d._id) } }) : 0;

  const notifications = (await c.notifications.deleteMany({ readAt: { $ne: null, $lt: new Date(now.getTime() - RETENTION.readNotificationDays * DAY) } })).deletedCount;

  const result = { pendingUploads: pending, rejectedUploads: rejected, verificationDocs, notifications };
  if (pending + rejected + verificationDocs + notifications > 0) await audit(null, "Retention sweep", "Scheduled data retention", { targetType: "system", meta: result });
  return result;
}
