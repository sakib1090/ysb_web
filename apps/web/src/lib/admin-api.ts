"use client";
/**
 * Data hooks and actions for the National Admin panel and other screens that read server-only lists.
 * Every request is authorised on the server; the UI role gate is only a convenience.
 * The offline demo build aliases this module to single/shims/admin-api.ts.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { Role, VerificationStatus } from "@ysb/shared";
import { api, ApiClientError, download } from "./api";
import { refreshCatalog, toast } from "./store";

export type ApiState<T> = { data: T | null; error: string | null; loading: boolean; reload: () => Promise<void> };

/** Fetch a GET endpoint (path relative to /api/v1) with loading and error state. Pass null to skip. */
export function useApi<T>(path: string | null): ApiState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!path);
  const seq = useRef(0);
  const load = useCallback(async () => {
    if (!path) return;
    const n = ++seq.current;
    setLoading(true);
    try {
      const d = await api<T>("GET", path);
      if (n === seq.current) {
        setData(d);
        setError(null);
      }
    } catch (e) {
      if (n === seq.current) setError(e instanceof Error ? e.message : "Could not load data.");
    } finally {
      if (n === seq.current) setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    void load();
  }, [load]);
  return { data, error, loading, reload: load };
}

type Ok = { ok: true } | { ok: false; error: string };
async function run(call: () => Promise<unknown>, opts: { catalog?: boolean } = {}): Promise<Ok> {
  try {
    await call();
    if (opts.catalog) await refreshCatalog();
    return { ok: true };
  } catch (e) {
    const msg = e instanceof ApiClientError ? e.message : "Something went wrong. Please try again.";
    toast("Action failed", msg, "error");
    return { ok: false, error: msg };
  }
}

// Response shapes (mirrors lib/services/admin.ts)
export type AuditRow = { id: string; at: string; actor: string; action: string; target: string };
export type Overview = {
  members: number; founderTotal: number; founderVerified: number; bizTotal: number; bizVerified: number; clubs: number; pendingApps: number; minorApps: number;
  pendingVerification: number; registrations: number; nominations: number; mentorship: number; openReports: number; jury: { done: number; total: number };
  growth: { label: string; value: number }[]; byDivision: { label: string; value: number }[]; recentAudit: AuditRow[];
};
export type Analytics = {
  active30: number; districtsReached: number; attendanceRate: number | null; opportunities: number;
  registrationsByMonth: { label: string; value: number }[]; topDistricts: { label: string; value: number }[]; businessesByCategory: { label: string; value: number }[]; membersByRole: { label: string; value: number }[];
};
export type AdminUser = { id: string; name: string; email: string; roles: Role[]; district: string; joined: string; verification: VerificationStatus; status: "Active" | "Suspended"; isMinor: boolean };
export type ModerationRow = { id: string; subject: string; subjectType: string; reason: string; by: string; date: string; status: "Open" | "Dismissed" | "Actioned"; safeguarding: boolean };
export type VerificationRow = { id: string; label: string; sub: string; status: VerificationStatus; date: string; docs: string };
export type CampusAppRow = { id: string; institution: string; type: string; districtId: string; clubName: string; organiser: string; advisor: string; motivation: string; status: "Submitted" | "Under review" | "Approved" | "Rejected" | "More information required"; created: string; minorsInvolved: boolean };
export type AdminEvent = { id: string; slug: string; title: string; organizer: string; date: string; type: string; registered: number; capacity: number; status: string };
export type Participants = { event: { id: string; slug: string; title: string; registeredBase: number }; participants: { id: string; name: string; status: string; team?: string; ticketCode: string; attended: boolean; minor: boolean }[] };
export type NominationRow = { id: string; categoryId: string; category: string; businessId: string; business: string; status: string; submitted: string; isNew: boolean; jury: string[] };
export type JuryData = {
  jury: { id: string; name: string; expertise: string; coi: string; assigned: number; completed: number }[];
  nominations: { id: string; label: string }[];
  evaluations: { id: string; business: string; category: string; jury: string; scores: Record<string, number>; total: number; max: number; corrected: boolean }[];
  juryAuditEntries: number;
};
export type MentorsAdmin = { openRequests: number; mentors: { id: string; slug: string; name: string; expertise: string[]; availability: "open" | "limited" | "paused"; sessions: number; verified: boolean }[] };
export type ContentRow = { id: string; title: string; slug: string; date: string; cat: string; status: "Published" | "Draft" | "Unpublished" | "Scheduled" };
export type ContentData = { stories: ContentRow[]; news: ContentRow[]; learning: ContentRow[]; pages: ContentRow[]; queue: { id: string; title: string; author: string; status: string | null }[] };
export type Settings = { publicReg: boolean; schools: boolean; investorVis: boolean; messaging: boolean; emailNotif: boolean; twoFA: boolean };
export type SettingsData = { settings: Settings; integrations: (readonly [string, string])[] };
export type ContentKind = "stories" | "news" | "learning" | "pages";
export type MfaStatus = { enabled: boolean; required: boolean; verified: boolean; recoveryCodesLeft: number };
export type MfaSetup = { secret: string; otpauthUri: string; qr: string };
export type SafeguardingCase = {
  id: string; reportId: string; subject: string; subjectType: string; summary: string;
  status: "open" | "investigating" | "escalated_external" | "closed"; assignee: string | null; openedAt: string; dueAt: string; overdue: boolean;
  timeline: { at: string; actor: string; action: string; note?: string }[];
};

export const adminActions = {
  setUserStatus: (id: string, status: "Active" | "Suspended") => run(() => api("PATCH", `/admin/users/${id}/status`, { status }), { catalog: true }),
  setUserRoles: (id: string, roles: Role[]) => run(() => api("PUT", `/admin/users/${id}/roles`, { roles }), { catalog: true }),
  moderate: (id: string, action: "dismiss" | "remove") => run(() => api("POST", `/admin/moderation/${id}`, { action }), { catalog: action === "remove" }),
  decideVerification: (kind: "founders" | "businesses" | "mentors", id: string, status: VerificationStatus, note?: string) => run(() => api("POST", `/admin/verification/${kind}/${id}`, { status, note: note || undefined }), { catalog: true }),
  decideCampus: (id: string, status: CampusAppRow["status"]) => run(() => api("PATCH", `/admin/campus-applications/${id}`, { status }), { catalog: true }),
  createEvent: (input: { title: string; type: string; date: string; capacity: number; status?: "Draft" | "Published" }) => run(() => api("POST", "/admin/events", input), { catalog: true }),
  markAttendance: (eventId: string, registrationId: string) => run(() => api("POST", `/admin/events/${eventId}/attendance`, { registrationId })),
  setNominationStatus: (id: string, status: string) => run(() => api("PATCH", `/admin/awards/nominations/${id}`, { status })),
  assignJury: (juryId: string, nominationId: string) => run(() => api("POST", "/admin/jury/assignments", { juryId, nominationId })),
  setContentStatus: (kind: ContentKind, id: string, status: "Published" | "Draft" | "Unpublished") => run(() => api("PATCH", `/admin/content/${kind}/${id}`, { status }), { catalog: true }),
  saveContent: (kind: ContentKind, id: string | null, input: { title: string; slug?: string; body?: string; seoTitle?: string; seoDescription?: string; status: "Published" | "Draft" }) =>
    run(() => (id ? api("PUT", `/admin/content/${kind}/${id}`, { ...input, kind }) : api("POST", "/admin/content", { ...input, kind })), { catalog: true }),
  updateSettings: (patch: Partial<Settings>) => run(() => api("PUT", "/admin/settings", patch)),
  resetMfa: (userId: string) => run(() => api("DELETE", `/admin/users/${userId}/2fa`)),
  updateCase: (id: string, patch: { status?: SafeguardingCase["status"]; assignToMe?: boolean; note?: string }) => run(() => api("PATCH", `/admin/safeguarding/${id}`, patch)),
  exportCSV: async (key: string) => {
    try {
      await download(`/admin/exports/${key}`, `ysb-${key}.csv`);
      toast("CSV exported", `ysb-${key}.csv`);
    } catch (e) {
      toast("Export failed", e instanceof Error ? e.message : undefined, "error");
    }
  },
};

/** Build and download a CSV in the browser from rows already on screen (formula-injection safe). */
export function downloadRowsCSV(name: string, rows: (string | number)[][]) {
  const cell = (c: string | number) => {
    let v = String(c);
    if (/^[=+\-@\t\r]/.test(v)) v = "'" + v;
    return `"${v.replace(/"/g, '""')}"`;
  };
  const csv = rows.map((r) => r.map(cell).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = name;
  a.click();
  toast("CSV exported", name);
}

// ───────── Two-factor authentication (admin step-up) and account deletion
export const useMfaStatus = () => useApi<MfaStatus>("/auth/2fa");

/** These throw ApiClientError so forms can show field errors next to the code or password input. */
export const mfaActions = {
  setup: (password: string) => api<MfaSetup>("POST", "/auth/2fa/setup", { password }),
  enable: (code: string) => api<{ recoveryCodes: string[] }>("POST", "/auth/2fa/enable", { code }),
  verify: (code: string) => api<MfaStatus>("POST", "/auth/2fa/verify", { code }),
  regenerate: (code: string) => api<{ recoveryCodes: string[] }>("POST", "/auth/2fa/recovery-codes", { code }),
  disable: (code: string, password: string) => api<{ enabled: false }>("POST", "/auth/2fa/disable", { code, password }),
};

export const useDeletionStatus = () => useApi<{ scheduledFor: string | null }>("/me/account-deletion");
export const accountActions = {
  requestDeletion: (password: string) => api<{ scheduledFor: string }>("POST", "/me/account-deletion", { password, confirm: "DELETE" }),
  cancelDeletion: () => api<{ cancelled: true }>("DELETE", "/me/account-deletion"),
};
