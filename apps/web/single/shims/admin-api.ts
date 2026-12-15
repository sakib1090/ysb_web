/**
 * OFFLINE DEMO admin data — the single-file build has no server, so admin screens read the fictional
 * demo records (the original prototype figures) from the offline store. Same interface as src/lib/admin-api.ts.
 */
import {
  awardCategories, clubs, districts, divisions, events, founders, institutions, jury, learning, mentors, news, nominations, opportunities, stories, findBusiness, districtById,
  type Role, type VerificationStatus,
} from "@ysb/shared";
import type * as A from "../../src/lib/admin-api";
import { auditRaw, getRaw, rawBusinesses, setRaw, toast, useDemo, type Raw } from "./store";

export type * from "../../src/lib/admin-api";
type Ok = { ok: true } | { ok: false; error: string };
const done = (): Promise<Ok> => Promise.resolve({ ok: true });

function compute(path: string, s: Raw): unknown {
  const [p, qs] = path.split("?");
  const q = new URLSearchParams(qs ?? "");
  const biz = rawBusinesses(s);
  const fv = (id: string, v: VerificationStatus) => s.verification[id] ?? v;
  if (p === "/admin/overview") {
    const pendingV = [...founders.filter((f) => ["pending", "under_review"].includes(fv(f.id, f.verification))), ...biz.filter((b) => ["pending", "under_review"].includes(b.verification))].length;
    return {
      members: 18420, founderTotal: founders.length, founderVerified: founders.filter((f) => fv(f.id, f.verification) === "verified").length, bizTotal: biz.length, bizVerified: biz.filter((b) => b.verification === "verified").length,
      clubs: clubs.length, pendingApps: s.clubApps.filter((a) => ["Submitted", "Under review", "More information required"].includes(a.status)).length, minorApps: s.clubApps.filter((a) => a.minorsInvolved && !["Approved", "Rejected"].includes(a.status)).length,
      pendingVerification: pendingV, registrations: events.reduce((a, e) => a + e.registered, 0), nominations: nominations.length + s.awardApps.length, mentorship: s.mentorship.length,
      openReports: 3 - s.resolvedReports.length, jury: { done: 6, total: 15 },
      growth: ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"].map((m, i) => ({ label: m, value: [11200, 12650, 13900, 15340, 16880, 18420][i] })),
      byDivision: divisions.map((d, i) => ({ label: d.name, value: [6420, 2980, 2210, 1940, 980, 1360, 1530, 1000][i] })),
      recentAudit: s.audit.slice(0, 5),
    } satisfies A.Overview;
  }
  if (p === "/admin/analytics") {
    const byCat: Record<string, number> = {};
    biz.forEach((b) => (byCat[b.category] = (byCat[b.category] ?? 0) + 1));
    return {
      active30: 7912, districtsReached: 52, attendanceRate: 71, opportunities: opportunities.length,
      registrationsByMonth: ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"].map((m, i) => ({ label: m, value: [1180, 1450, 1250, 1440, 1540, 1540][i] })),
      topDistricts: districts.map((d, i) => ({ label: d.name, value: Math.round(((i * 7919) % 400) + (d.id === "dhaka" ? 3200 : d.id === "chattogram" ? 1500 : 60)) })).sort((a, b) => b.value - a.value).slice(0, 8),
      businessesByCategory: Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value })),
      membersByRole: [{ label: "Students", value: 11200 }, { label: "Founders", value: 4620 }, { label: "Mentors", value: 410 }, { label: "Investors", value: 90 }, { label: "Other", value: 2100 }],
    } satisfies A.Analytics;
  }
  if (p === "/admin/users") {
    const qq = (q.get("q") ?? "").toLowerCase();
    const role = q.get("role") ?? "";
    const users: A.AdminUser[] = [
      ...founders.map((f) => ({ id: f.id, name: f.name, email: `${f.slug.split("-")[0]}@member.example`, roles: ["founder"] as Role[], district: f.districtId, joined: f.joined, verification: fv(f.id, f.verification), status: s.userStatus[f.id] ?? "Active", isMinor: false })),
      ...mentors.map((m) => ({ id: m.id, name: m.name, email: `${m.slug.split("-")[0]}@member.example`, roles: ["mentor"] as Role[], district: m.districtId, joined: "2025-06-01", verification: (m.verified ? "verified" : "pending") as VerificationStatus, status: s.userStatus[m.id] ?? "Active", isMinor: false })),
    ].filter((u) => (!qq || u.name.toLowerCase().includes(qq)) && (!role || u.roles.includes(role as Role)));
    return { total: users.length, users };
  }
  if (p === "/admin/moderation")
    return [
      { id: "ur1", subject: "Profile: “Quick Loan BD”", subjectType: "other", reason: "Spam or scam", by: "3 members", date: "2026-11-24", safeguarding: false },
      { id: "ur2", subject: "Collaboration request from a new account", subjectType: "other", reason: "Harassment or unwanted contact", by: "1 member", date: "2026-11-23", safeguarding: false },
      { id: "ur3", subject: "Event comment", subjectType: "other", reason: "Inappropriate content", by: "1 member", date: "2026-11-21", safeguarding: false },
    ].map((r) => ({ ...r, status: s.resolvedReports.includes(r.id) ? "Dismissed" : "Open" })) satisfies A.ModerationRow[];
  if (p.startsWith("/admin/verification/")) {
    const kind = p.split("/").pop();
    if (kind === "founders") return founders.map((f) => ({ id: f.id, label: f.name, sub: f.headline, status: fv(f.id, f.verification), date: f.joined, docs: "National ID (front & back)" }));
    if (kind === "businesses") return biz.map((b) => ({ id: b.id, label: b.name, sub: `${b.category} · ${districtById(b.districtId)?.name}`, status: b.verification, date: b.createdAt, docs: "Trade licence, TIN certificate" }));
    return mentors.map((m) => ({ id: m.id, label: m.name, sub: m.title, status: fv(m.id, m.verified ? "verified" : "pending"), date: "2025-06-01", docs: "CV, 2 references" }));
  }
  if (p === "/admin/campus-applications") return s.clubApps;
  if (p === "/admin/events") return events.map((e) => ({ id: e.id, slug: e.slug, title: e.title, organizer: e.organizer, date: e.date, type: e.type, registered: e.registered, capacity: e.capacity, status: "Published" })) satisfies A.AdminEvent[];
  if (p.startsWith("/admin/events/") && p.endsWith("/participants")) {
    const ev = events.find((e) => e.id === p.split("/")[3])!;
    const mine = s.eventRegs[ev.slug];
    return {
      event: { id: ev.id, slug: ev.slug, title: ev.title, registeredBase: 0 },
      participants: [{ id: "mine", name: "Nusrat Jahan", status: "Registered", ticketCode: "DEMO", attended: !!mine?.attended, minor: false }, ...founders.slice(2, 8).map((x) => ({ id: x.id, name: x.name, status: "Registered", ticketCode: "DEMO", attended: false, minor: false }))],
    } satisfies A.Participants;
  }
  if (p === "/admin/awards/nominations") {
    const all = [...nominations.map((n) => ({ ...n, isNew: false })), ...s.awardApps.map((a) => ({ id: a.id, categoryId: a.categoryId, businessId: a.businessId, status: a.status, submitted: a.submitted, jury: [] as string[], isNew: true }))];
    return all.map((n) => ({ id: n.id, categoryId: n.categoryId, category: awardCategories.find((c) => c.id === n.categoryId)?.name ?? "", businessId: n.businessId, business: biz.find((b) => b.id === n.businessId)?.name ?? "", status: n.status, submitted: n.submitted, isNew: n.isNew, jury: (n.jury ?? []).map((j) => jury.find((x) => x.id === j)?.name ?? "") })) satisfies A.NominationRow[];
  }
  if (p === "/admin/jury")
    return {
      jury: jury.map((j) => ({ id: j.id, name: j.name, expertise: j.expertise, coi: j.coi, assigned: j.assigned, completed: j.completed })),
      nominations: nominations.map((n) => ({ id: n.id, label: `${findBusiness(n.businessId)?.name} — ${awardCategories.find((c) => c.id === n.categoryId)?.name}` })),
      evaluations: nominations.filter((n) => n.scores).map((n) => ({ id: n.id, business: findBusiness(n.businessId)?.name ?? "", category: awardCategories.find((c) => c.id === n.categoryId)?.name ?? "", jury: "Ms. Tahira Islam", scores: n.scores!, total: Object.values(n.scores!).reduce((a, b) => a + b, 0), max: 60, corrected: false })),
      juryAuditEntries: s.audit.filter((a) => a.action.toLowerCase().includes("jury")).length,
    } satisfies A.JuryData;
  if (p === "/admin/mentors") return { openRequests: s.mentorship.filter((m) => m.status === "Pending").length, mentors: mentors.map((m) => ({ id: m.id, slug: m.slug, name: m.name, expertise: m.expertise, availability: m.availability, sessions: m.sessions, verified: m.verified })) } satisfies A.MentorsAdmin;
  if (p === "/admin/content") {
    const st = (id: string) => s.contentStatus[id] ?? "Published";
    return {
      stories: stories.map((x) => ({ id: x.id, title: x.title, slug: x.slug, date: x.date, cat: x.category, status: st(x.id) })),
      news: news.map((x) => ({ id: x.id, title: x.title, slug: x.slug, date: x.date, cat: x.category, status: st(x.id) })),
      learning: learning.map((x) => ({ id: x.id, title: x.title, slug: x.slug, date: "2026-09-01", cat: x.format, status: st(x.id) })),
      pages: ["Homepage hero", "About — Mission & Vision", "Governance", "Footer", "Privacy Policy", "Child Safeguarding Policy"].map((t, i) => ({ id: "pg" + i, title: t, slug: t.toLowerCase().replace(/[^a-z]+/g, "-"), date: "2026-11-01", cat: "Page", status: st("pg" + i) })),
      queue: [{ id: "cs1", title: "How we sold 500 pitha boxes in one weekend", author: "Maliha Rahman (member)", status: s.contentStatus.cs1 ?? null }],
    } satisfies A.ContentData;
  }
  if (p === "/admin/audit") {
    const qq = (q.get("q") ?? "").toLowerCase();
    return s.audit.filter((a) => !qq || [a.action, a.target, a.actor].join(" ").toLowerCase().includes(qq));
  }
  if (p === "/admin/safeguarding") return { cases: [] as A.SafeguardingCase[] };
  if (p === "/auth/2fa") return { enabled: false, required: false, verified: true, recoveryCodesLeft: 0 } satisfies A.MfaStatus;
  if (p === "/me/account-deletion") return { scheduledFor: null };
  if (p === "/admin/settings") return { settings: s.settings as A.Settings, integrations: [["Database (MongoDB)", "Offline demo"], ["File storage (S3/R2)", "Not connected"], ["Email (Resend)", "Not connected"], ["Authentication", "Simulated"]] } satisfies A.SettingsData;
  return null;
}

export function useApi<T>(path: string | null): A.ApiState<T> {
  const data = useDemo(() => (path ? (compute(path, getRaw()) as T) : null));
  return { data, error: null, loading: false, reload: async () => undefined };
}

const label = (id: string) => [...founders, ...mentors].find((x) => x.id === id)?.name ?? rawBusinesses(getRaw()).find((b) => b.id === id)?.name ?? id;
export const adminActions = {
  setUserStatus: (id: string, status: "Active" | "Suspended") => (setRaw((s) => auditRaw({ ...s, userStatus: { ...s.userStatus, [id]: status } }, status === "Suspended" ? "Suspended user" : "Reactivated user", label(id))), done()),
  setUserRoles: (id: string, roles: Role[]) => (setRaw((s) => auditRaw(s, "Roles updated", `${label(id)}: ${roles.join(", ")}`)), done()),
  moderate: (id: string, action: "dismiss" | "remove") => (setRaw((s) => auditRaw({ ...s, resolvedReports: [...s.resolvedReports, id] }, action === "dismiss" ? "Report dismissed" : "Content removed after report", id)), done()),
  decideVerification: (_kind: string, id: string, status: VerificationStatus) => (setRaw((s) => auditRaw({ ...s, verification: { ...s.verification, [id]: status } }, `Verification → ${status.replace("_", " ")}`, label(id))), done()),
  decideCampus: (id: string, status: A.CampusAppRow["status"]) => (setRaw((s) => auditRaw({ ...s, clubApps: s.clubApps.map((a) => (a.id === id ? { ...a, status } : a)) }, `Campus application → ${status}`, s.clubApps.find((a) => a.id === id)?.institution ?? id)), done()),
  createEvent: (input: { title: string }) => (setRaw((s) => auditRaw(s, "Event created (draft)", input.title)), done()),
  markAttendance: (eventId: string, _registrationId: string) => {
    const ev = events.find((e) => e.id === eventId)!;
    setRaw((s) => auditRaw({ ...s, eventRegs: { ...s.eventRegs, [ev.slug]: { ...(s.eventRegs[ev.slug] ?? { status: "Registered", at: new Date().toISOString() }), attended: true } } }, "Attendance recorded", ev.title));
    return done();
  },
  setNominationStatus: (_id: string, _status: string) => done(),
  assignJury: (juryId: string, nominationId: string) => {
    const j = jury.find((x) => x.id === juryId)!;
    const n = nominations.find((x) => x.id === nominationId)!;
    setRaw((s) => auditRaw(s, "Assigned jury", `${findBusiness(n.businessId)?.name} → ${j.name}`));
    return done();
  },
  setContentStatus: (_kind: A.ContentKind, id: string, status: "Published" | "Draft" | "Unpublished") => (setRaw((s) => auditRaw({ ...s, contentStatus: { ...s.contentStatus, [id]: status } }, `Content → ${status}`, id)), done()),
  saveContent: (_kind: A.ContentKind, id: string | null, input: { title: string; status: "Published" | "Draft" }) => (setRaw((s) => auditRaw(id ? { ...s, contentStatus: { ...s.contentStatus, [id]: input.status } } : s, `Content → ${input.status}`, input.title)), done()),
  updateCase: (_id: string, _patch: unknown) => done(),
  resetMfa: (_userId: string) => done(),
  updateSettings: (patch: Partial<A.Settings>) => (setRaw((s) => Object.entries(patch).reduce((acc, [k, v]) => auditRaw({ ...acc, settings: { ...acc.settings, [k]: !!v } }, "Platform setting changed", `${k} → ${v}`), s)), done()),
  exportCSV: async (key: string) => {
    const s = getRaw();
    const biz = rawBusinesses(s);
    downloadRowsCSV(`ysb-${key}.csv`, [["Division", "Members", "Founders", "Businesses", "Clubs"], ...divisions.map((dv) => [dv.name, founders.filter((f) => districtById(f.districtId)?.divisionId === dv.id).length * 120, founders.filter((f) => districtById(f.districtId)?.divisionId === dv.id).length, biz.filter((b) => districtById(b.districtId)?.divisionId === dv.id).length, clubs.filter((c) => districtById(institutions.find((i) => i.id === c.institutionId)!.districtId)?.divisionId === dv.id).length])]);
  },
};

export function downloadRowsCSV(name: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = name;
  a.click();
  toast("CSV exported", name);
}

// Two-factor and account deletion need a server; the offline demo shows the screens without them.
const offline = () => Promise.reject(new Error("Not available in the offline demo."));
export const useMfaStatus = () => useApi<A.MfaStatus>("/auth/2fa");
export const mfaActions = { setup: offline, enable: offline, verify: offline, regenerate: offline, disable: offline } as unknown as typeof A.mfaActions;
export const useDeletionStatus = () => useApi<{ scheduledFor: string | null }>("/me/account-deletion");
export const accountActions = { requestDeletion: offline, cancelDeletion: offline } as unknown as typeof A.accountActions;
