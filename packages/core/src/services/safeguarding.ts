import "server-only";
import { ObjectId } from "mongodb";
import { cols } from "../db/collections";
import type { SafeguardingCaseDoc, UserReportDoc } from "../db/types";
import type { Viewer } from "../auth/session";
import { notFound } from "../http";
import { audit, notify } from "./platform";
import { appUrl, queueMail } from "./email";

/**
 * Safeguarding escalation. Every report filed under "Safeguarding concern" opens a case with a 24-hour
 * response target. Safeguarding leads (National Admins, plus SAFEGUARDING_EMAIL if set) are alerted when the
 * case opens and again if it is still open when the target passes. Alerts never contain the report's details:
 * those are only visible inside the admin panel.
 */
export const SLA_HOURS = Number(process.env.SAFEGUARDING_SLA_HOURS ?? 24);

async function leads() {
  const { users } = await cols();
  const admins = await users.find({ roles: "national_admin", status: "Active", deletedAt: { $in: [null, undefined] } }, { projection: { _id: 1, email: 1 } }).toArray();
  const emails = new Set(admins.map((a) => a.email));
  if (process.env.SAFEGUARDING_EMAIL) emails.add(process.env.SAFEGUARDING_EMAIL.toLowerCase());
  return { ids: admins.map((a) => a._id), emails: [...emails] };
}

async function alertLeads(subject: string, text: string) {
  const l = await leads();
  for (const id of l.ids) await notify(id, { kind: "announcement", title: subject, body: "Open Admin → Moderation to review it.", href: "/admin/reports/" });
  for (const to of l.emails) await queueMail({ to, subject, text });
}

export async function openCase(report: UserReportDoc) {
  const { safeguardingCases } = await cols();
  const now = new Date();
  const doc: SafeguardingCaseDoc = {
    _id: new ObjectId(),
    reportId: report._id,
    subject: report.subject,
    subjectType: report.subjectType,
    subjectId: report.subjectId,
    summary: String(report.detail ?? report.reason).slice(0, 2000),
    status: "open",
    assigneeId: null,
    openedAt: now,
    dueAt: new Date(now.getTime() + SLA_HOURS * 3600_000),
    breachAlertedAt: null,
    timeline: [{ at: now, actorId: report.reporterId ?? null, action: "Case opened from a safeguarding report" }],
  };
  await safeguardingCases.insertOne(doc);
  await alertLeads(
    "New safeguarding concern reported",
    `A safeguarding concern was reported on YSB. Please review it within ${SLA_HOURS} hours:\n${appUrl("/admin/reports/")}\n\nDetails are only available inside the admin panel.`,
  );
  return doc;
}

export function caseOut(c: SafeguardingCaseDoc, names: Map<string, string> = new Map()) {
  return {
    id: c._id.toHexString(),
    reportId: c.reportId.toHexString(),
    subject: c.subject,
    subjectType: c.subjectType,
    summary: c.summary,
    status: c.status,
    assignee: c.assigneeId ? (names.get(c.assigneeId.toHexString()) ?? "Admin") : null,
    openedAt: c.openedAt.toISOString(),
    dueAt: c.dueAt.toISOString(),
    overdue: c.status !== "closed" && c.dueAt < new Date(),
    timeline: c.timeline.map((t) => ({ at: t.at.toISOString(), actor: t.actorId ? (names.get(t.actorId.toHexString()) ?? "Member") : "System", action: t.action, note: t.note })),
  };
}

export async function listCases(status?: string) {
  const { safeguardingCases, users } = await cols();
  const filter = status === "closed" ? { status: "closed" as const } : { status: { $ne: "closed" as const } };
  const rows = await safeguardingCases.find(filter).sort({ dueAt: 1 }).limit(500).toArray();
  const ids = [...new Set(rows.flatMap((r) => [r.assigneeId, ...r.timeline.map((t) => t.actorId)]).filter((x): x is ObjectId => !!x).map((x) => x.toHexString()))];
  const people = await users.find({ _id: { $in: ids.map((i) => new ObjectId(i)) } }, { projection: { name: 1 } }).toArray();
  const names = new Map(people.map((p) => [p._id.toHexString(), p.name]));
  return rows.map((r) => caseOut(r, names));
}

export async function updateCase(v: Viewer, id: ObjectId, input: { status?: SafeguardingCaseDoc["status"]; assignToMe?: boolean; note?: string }) {
  const { safeguardingCases, reports } = await cols();
  const c = await safeguardingCases.findOne({ _id: id });
  if (!c) throw notFound("Case not found.");
  const now = new Date();
  const set: Partial<SafeguardingCaseDoc> = {};
  const actions: string[] = [];
  if (input.assignToMe) {
    set.assigneeId = v.user._id;
    actions.push("Assigned to self");
  }
  if (input.status && input.status !== c.status) {
    set.status = input.status;
    if (input.status === "closed") set.closedAt = now;
    actions.push(`Status: ${input.status.replace("_", " ")}`);
  }
  const entry = { at: now, actorId: v.user._id, action: actions.join(" · ") || "Note added", note: input.note };
  await safeguardingCases.updateOne({ _id: id }, { $set: set, $push: { timeline: entry } });
  if (input.status === "closed") await reports.updateOne({ _id: c.reportId, status: "Open" }, { $set: { status: "Actioned", resolvedBy: v.user._id, updatedAt: now } });
  await audit(v, `Safeguarding case: ${entry.action}`, c.subject, { targetType: "safeguarding_case", targetId: id.toHexString() });
  const updated = (await safeguardingCases.findOne({ _id: id }))!;
  return caseOut(updated, new Map([[v.user._id.toHexString(), v.user.name]]));
}

/** Runs every 15 minutes from the `safeguarding.sla` job: one alert per case that passes its target. */
export async function checkSla(now = new Date()) {
  const { safeguardingCases } = await cols();
  const overdue = await safeguardingCases.find({ status: { $in: ["open", "investigating"] }, dueAt: { $lt: now }, breachAlertedAt: null }).toArray();
  for (const c of overdue) {
    const claimed = await safeguardingCases.updateOne({ _id: c._id, breachAlertedAt: null }, { $set: { breachAlertedAt: now }, $push: { timeline: { at: now, actorId: null, action: `Response target of ${SLA_HOURS} hours passed; leads alerted` } } });
    if (!claimed.modifiedCount) continue;
    await alertLeads(
      "Safeguarding case overdue",
      `A safeguarding case opened ${c.openedAt.toISOString().slice(0, 16).replace("T", " ")} UTC has passed its ${SLA_HOURS}-hour response target and is still ${c.status}.\n${appUrl("/admin/reports/")}`,
    );
    await audit(null, "Safeguarding case overdue", c.subject, { targetType: "safeguarding_case", targetId: c._id.toHexString() });
  }
  return { alerted: overdue.length };
}
