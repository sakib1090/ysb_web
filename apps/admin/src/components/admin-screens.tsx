"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import {
  Users, ShieldCheck, Building2, School, CalendarDays, Trophy, HeartHandshake, Flag, Download, Search, Check, X, MessageSquareWarning, FileText, Lock, Eye, Plus, Gavel, Activity, AlertTriangle,
} from "lucide-react";
import { roleLabels, verificationLabels, formatDate, placeLabel, districtById, type Role, type VerificationStatus } from "@ysb/shared";
import { toast, useCatalog, demoMode } from "@/lib/store";
import {
  adminActions, downloadRowsCSV, useApi,
  type AdminEvent, type AdminUser, type Analytics, type AuditRow, type CampusAppRow, type JuryData, type MentorsAdmin, type ModerationRow, type NominationRow, type Overview, type Participants, type SafeguardingCase, type SettingsData, type VerificationRow,
} from "@/lib/admin-api";
import { cn } from "@/lib/cn";
import { Alert, Avatar, Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, Field, Input, Logo, Modal, Select, Skeleton, Stat, Switch, Table, Tabs, Td, Textarea } from "@ysb/ui/primitives";
import { BarChart, HBarList, LineChart, StackBar } from "@ysb/ui/charts";
import { VerificationBadge } from "./badges";
import { PageHeader } from "./shell";

const DemoNote = () => (demoMode ? <Badge tone="amber">Includes fictional seed records</Badge> : null);
const fmt = (n: number) => n.toLocaleString("en-IN");

/** Loading and error states for server-loaded admin data (never falls back to demo data). */
function Loadable<T>({ q, children, rows = 4 }: { q: { data: T | null; error: string | null; loading: boolean; reload: () => void }; children: (d: T) => ReactNode; rows?: number }) {
  if (q.error && !q.data)
    return (
      <Alert tone="error" title="Couldn't load this data">
        {q.error}{" "}
        <button className="font-medium underline" onClick={() => q.reload()}>
          Try again
        </button>
      </Alert>
    );
  if (!q.data)
    return (
      <div className="space-y-3">
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className="h-16" />
        ))}
      </div>
    );
  return <>{children(q.data)}</>;
}

// ───────── Overview
export function AdminOverview() {
  const q = useApi<Overview>("/admin/overview");
  const pendingV = q.data?.pendingVerification ?? 0;
  return (
    <>
      <PageHeader eyebrow="National Admin" title="Platform overview" description="Health of the YSB ecosystem across 8 divisions." actions={<><Button href="/verification"><ShieldCheck className="size-4" /> Verification queue ({pendingV})</Button><Button href="/reports" variant="outline">Reports</Button></>} />
      <div className="mb-4 flex justify-end"><DemoNote /></div>
      <Loadable q={q} rows={6}>
        {(o) => (
          <>
            <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
              <Stat label="Total members" value={fmt(o.members)} hint="active accounts" icon={Users} />
              <Stat label="Verified founders" value={o.founderVerified} hint={`of ${o.founderTotal} profiles`} icon={ShieldCheck} />
              <Stat label="Businesses" value={o.bizTotal} hint={`${o.bizVerified} verified`} icon={Building2} />
              <Stat label="Campus clubs" value={o.clubs} hint={`${o.pendingApps} applications pending`} icon={School} />
              <Stat label="Pending verification" value={o.pendingVerification} icon={AlertTriangle} />
              <Stat label="Event registrations" value={fmt(o.registrations)} icon={CalendarDays} />
              <Stat label="Award nominations" value={o.nominations} icon={Trophy} />
              <Stat label="Mentorship requests" value={o.mentorship} icon={HeartHandshake} />
            </div>
            <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
              <Card><CardHeader title="Membership growth" description="Registered members, last 6 months" /><div className="p-5"><LineChart data={o.growth} /></div></Card>
              <Card><CardHeader title="Members by division" /><div className="p-5"><HBarList data={o.byDivision} /></div></Card>
            </div>
            <div className="mt-6 grid gap-6 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <CardHeader title="Needs attention" />
                <ul className="divide-y divide-ink-100 text-sm">
                  <li className="flex items-center gap-3 px-5 py-3"><ShieldCheck className="size-4 text-amber-600" /><span className="flex-1">{o.pendingVerification} verification requests waiting</span><Button size="sm" variant="ghost" href="/verification">Review</Button></li>
                  <li className="flex items-center gap-3 px-5 py-3"><School className="size-4 text-amber-600" /><span className="flex-1">{o.pendingApps} campus club applications{o.minorApps ? ` (${o.minorApps} involve${o.minorApps === 1 ? "s" : ""} minors)` : ""}</span><Button size="sm" variant="ghost" href="/campus">Review</Button></li>
                  <li className="flex items-center gap-3 px-5 py-3"><Flag className="size-4 text-red-600" /><span className="flex-1">{o.openReports} user reports in moderation queue</span><Button size="sm" variant="ghost" href="/users?tab=reports">Review</Button></li>
                  <li className="flex items-center gap-3 px-5 py-3"><Gavel className="size-4 text-ink-500" /><span className="flex-1">Jury evaluations {o.jury.done} of {o.jury.total} complete</span><Button size="sm" variant="ghost" href="/jury">Open</Button></li>
                </ul>
              </Card>
              <Card>
                <CardHeader title="Recent admin activity" action={<Link href="/audit" className="text-sm font-medium text-brand-700">Audit log</Link>} />
                <ul className="divide-y divide-ink-100">{o.recentAudit.map((a) => <li key={a.id} className="px-5 py-3"><p className="text-sm">{a.action}</p><p className="text-xs text-ink-500">{a.target} · {a.actor}</p></li>)}</ul>
              </Card>
            </div>
          </>
        )}
      </Loadable>
    </>
  );
}

// ───────── Users & roles (+ moderation)
const perms = ["View public directory", "Manage own profile", "Create businesses", "Request mentorship", "Manage club members", "Review campus reports", "Verify users & businesses", "Manage events", "Manage awards & jury", "Publish content", "View analytics", "Manage roles"];
const matrix: Record<string, number[]> = {
  Student: [1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0], Founder: [1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0], Mentor: [1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "Club Admin": [1, 1, 0, 1, 1, 0, 0, 1, 0, 0, 0, 0], "District Coord.": [1, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0], "National Admin": [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
};

export function AdminUsers() {
  const initialTab = useSearchParams().get("tab");
  const [tab, setTab] = useState<"users" | "roles" | "reports">(initialTab === "reports" ? "reports" : "users");
  const [q, setQ] = useState("");
  const [roleF, setRoleF] = useState("");
  const [confirm, setConfirm] = useState<{ id: string; name: string; next: "Active" | "Suspended" } | null>(null);
  const [roleEdit, setRoleEdit] = useState<AdminUser | null>(null);
  const [roleSel, setRoleSel] = useState<Role[]>([]);
  const [mfaReset, setMfaReset] = useState<AdminUser | null>(null);
  const usersQ = useApi<{ total: number; users: AdminUser[] }>(`/admin/users?q=${encodeURIComponent(q)}&role=${encodeURIComponent(roleF)}`);
  const reportsQ = useApi<ModerationRow[]>("/admin/moderation");
  const users = usersQ.data?.users ?? [];
  const reports = reportsQ.data ?? [];
  const open = reports.filter((r) => r.status === "Open").length;
  return (
    <>
      <PageHeader title="Users & roles" description="Search members, manage roles and handle moderation reports." actions={<Button variant="outline" onClick={() => downloadRowsCSV("ysb-users.csv", [["Name", "Roles", "District", "Joined", "Verification", "Status"], ...users.map((u) => [u.name, u.roles.join("|"), placeLabel(u.district), u.joined, u.verification, u.status])])}><Download className="size-4" /> Export CSV</Button>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "users", label: "Users", count: usersQ.data?.total ?? 0 }, { value: "roles", label: "Roles & permissions" }, { value: "reports", label: "Moderation", count: open }]} />
      {tab === "users" && (
        <>
          <div className="my-5 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" className="pl-9" aria-label="Search users" /></div>
            <Select value={roleF} onChange={(e) => setRoleF(e.target.value)} aria-label="Role filter" className="sm:w-48"><option value="">All roles</option><option value="founder">Founder</option><option value="mentor">Mentor</option></Select>
          </div>
          <Loadable q={usersQ}>
            {() => (
              <Card>
                <Table head={["Member", "Roles", "District", "Joined", "Verification", "Status", ""]}>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <Td><span className="flex items-center gap-2.5"><Avatar name={u.name} size={30} /><span><span className="block font-medium">{u.name}</span><span className="block text-xs text-ink-500">{u.email}</span></span></span></Td>
                      <Td>{u.roles.map((r) => <Badge key={r} tone="outline">{roleLabels[r]}</Badge>)}</Td>
                      <Td className="text-ink-500">{districtById(u.district)?.name}</Td>
                      <Td className="text-ink-500">{formatDate(u.joined)}</Td>
                      <Td><VerificationBadge status={u.verification} /></Td>
                      <Td><Badge tone={u.status === "Active" ? "green" : "red"}>{u.status}</Badge></Td>
                      <Td className="text-right whitespace-nowrap"><Button size="sm" variant="ghost" onClick={() => { setRoleEdit(u); setRoleSel(u.roles); }}>Roles</Button><Button size="sm" variant="ghost" className={u.status === "Active" ? "text-red-600" : ""} onClick={() => setConfirm({ id: u.id, name: u.name, next: u.status === "Active" ? "Suspended" : "Active" })}>{u.status === "Active" ? "Suspend" : "Reactivate"}</Button></Td>
                    </tr>
                  ))}
                </Table>
                {!users.length && <div className="p-5"><EmptyState icon={Users} title="No matching members" body="Try a different name or role." /></div>}
              </Card>
            )}
          </Loadable>
        </>
      )}
      {tab === "roles" && (
        <Card className="mt-6">
          <CardHeader title="Permission matrix" description="Permissions are checked on the server for every request; roles are bundles of permissions. Users can hold several roles." />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead><tr className="border-b border-ink-200 bg-ink-50 text-left text-xs text-ink-500"><th className="px-5 py-2.5 font-medium">Permission</th>{Object.keys(matrix).map((r) => <th key={r} className="px-3 py-2.5 text-center font-medium">{r}</th>)}</tr></thead>
              <tbody className="divide-y divide-ink-100">{perms.map((p, i) => <tr key={p}><td className="px-5 py-2.5">{p}</td>{Object.values(matrix).map((row, j) => <td key={j} className="px-3 py-2.5 text-center">{row[i] ? <Check className="mx-auto size-4 text-brand-600" /> : <span className="text-ink-300">—</span>}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </Card>
      )}
      {tab === "reports" && (
        <div className="mt-6 space-y-6">
          <SafeguardingCases />
          <Loadable q={reportsQ}>
            {() => (
              <Card>
                <Table head={["Reported item", "Reason", "Reported by", "Date", ""]}>
                  {reports.map((r) => (
                    <tr key={r.id} className={cn(r.status !== "Open" && "opacity-50")}>
                      <Td className="font-medium">{r.subject}</Td><Td><Badge tone={r.reason.startsWith("Harass") || r.safeguarding ? "red" : "amber"}>{r.reason}</Badge></Td><Td className="text-ink-500">{r.by}</Td><Td className="text-ink-500">{formatDate(r.date)}</Td>
                      <Td className="text-right whitespace-nowrap">{r.status !== "Open" ? <Badge tone="green">Resolved</Badge> : <><Button size="sm" variant="ghost" onClick={async () => { if ((await adminActions.moderate(r.id, "dismiss")).ok) { toast("Report dismissed"); void reportsQ.reload(); } }}>Dismiss</Button><Button size="sm" variant="danger" onClick={async () => { if ((await adminActions.moderate(r.id, "remove")).ok) { toast("Content removed", "Logged in audit trail."); void reportsQ.reload(); } }}>Remove content</Button></>}</Td>
                    </tr>
                  ))}
                </Table>
                {!reports.length && <div className="p-5"><EmptyState icon={Flag} title="No reports" body="Member reports appear here for review." /></div>}
              </Card>
            )}
          </Loadable>
        </div>
      )}
      <ConfirmDialog open={!!confirm} onClose={() => setConfirm(null)} onConfirm={async () => { const c = confirm!; if ((await adminActions.setUserStatus(c.id, c.next)).ok) { toast(`${c.name} ${c.next === "Suspended" ? "suspended" : "reactivated"}`, "Recorded in audit log."); void usersQ.reload(); } }} title={confirm?.next === "Suspended" ? "Suspend this user?" : "Reactivate this user?"} body={confirm?.next === "Suspended" ? `${confirm?.name} won't be able to log in or appear in directories until reactivated.` : `${confirm?.name} will regain access.`} confirmLabel={confirm?.next === "Suspended" ? "Suspend" : "Reactivate"} danger={confirm?.next === "Suspended"} />
      <Modal open={!!roleEdit} onClose={() => setRoleEdit(null)} title={`Roles for ${roleEdit?.name}`} footer={<><Button variant="outline" onClick={() => setRoleEdit(null)}>Cancel</Button><Button disabled={!roleSel.length} onClick={async () => { const u = roleEdit!; if ((await adminActions.setUserRoles(u.id, roleSel)).ok) { setRoleEdit(null); toast("Roles updated", "Recorded in audit log."); void usersQ.reload(); } }}>Save roles</Button></>}>
        <div className="grid grid-cols-2 gap-2">{Object.entries(roleLabels).filter(([k]) => k !== "national_admin").map(([k, v]) => <label key={k} className="flex items-center gap-2 rounded-lg border border-ink-200 px-3 py-2 text-sm"><input type="checkbox" className="accent-brand-600" checked={roleSel.includes(k as Role)} onChange={(e) => setRoleSel((x) => (e.target.checked ? [...x, k as Role] : x.filter((y) => y !== k)))} /> {v}</label>)}</div>
        <Alert tone="warning" className="mt-4">Assigning National Admin requires Super Admin approval and two-factor authentication.</Alert>
        <button type="button" className="mt-3 text-sm font-medium text-red-600 hover:underline" onClick={() => { setMfaReset(roleEdit); setRoleEdit(null); }}>Reset this member&apos;s two-factor authentication…</button>
      </Modal>
      <ConfirmDialog open={!!mfaReset} onClose={() => setMfaReset(null)} onConfirm={async () => { const u = mfaReset!; if ((await adminActions.resetMfa(u.id)).ok) toast("Two-factor reset", `${u.name} has been signed out and will set it up again.`); }} title="Reset two-factor authentication?" body={`Use this only after confirming ${mfaReset?.name ?? "the member"}'s identity outside YSB (for example a call to a known number). They'll be signed out everywhere.`} confirmLabel="Reset" danger />
    </>
  );
}

/** Safeguarding cases opened from reports, most urgent first. Hidden when there are none open. */
function SafeguardingCases() {
  const q = useApi<{ cases: SafeguardingCase[] }>("/admin/safeguarding");
  const [noteFor, setNoteFor] = useState<SafeguardingCase | null>(null);
  const [note, setNote] = useState("");
  const cases = q.data?.cases ?? [];
  if (!q.data || !cases.length) return null;
  const update = async (id: string, patch: Parameters<typeof adminActions.updateCase>[1], msg: string) => {
    if ((await adminActions.updateCase(id, patch)).ok) {
      toast(msg, "Recorded in the case timeline and audit log.");
      void q.reload();
    }
  };
  const label: Record<SafeguardingCase["status"], string> = { open: "Open", investigating: "Investigating", escalated_external: "Referred externally", closed: "Closed" };
  return (
    <Card className="border-red-200">
      <CardHeader title="Safeguarding cases" description="Respond within 24 hours. Leads are alerted again when a case passes its target." />
      <Table head={["Concern", "Opened", "Respond by", "Status", "Lead", ""]}>
        {cases.map((c) => (
          <tr key={c.id}>
            <Td><span className="block font-medium">{c.subject}</span><span className="block max-w-xs truncate text-xs text-ink-500" title={c.summary}>{c.summary}</span></Td>
            <Td className="whitespace-nowrap text-ink-500">{formatDate(c.openedAt)}</Td>
            <Td className="whitespace-nowrap">{c.overdue ? <Badge tone="red"><AlertTriangle className="size-3" /> Overdue</Badge> : <span className="tabular-nums text-ink-700">{new Date(c.dueAt).toLocaleString("sv-SE", { timeZone: "Asia/Dhaka" }).slice(0, 16)}</span>}</Td>
            <Td>
              <Select aria-label="Case status" value={c.status} onChange={(e) => void update(c.id, { status: e.target.value as SafeguardingCase["status"] }, "Case updated")} className="h-8 w-44 text-xs">
                {Object.entries(label).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </Td>
            <Td className="text-ink-500">{c.assignee ?? "Unassigned"}</Td>
            <Td className="text-right whitespace-nowrap">
              {!c.assignee && <Button size="sm" variant="ghost" onClick={() => void update(c.id, { assignToMe: true }, "Case assigned to you")}>Take case</Button>}
              <Button size="sm" variant="ghost" onClick={() => { setNoteFor(c); setNote(""); }}>Add note</Button>
            </Td>
          </tr>
        ))}
      </Table>
      <Modal open={!!noteFor} onClose={() => setNoteFor(null)} title="Add a case note" description={noteFor?.subject} size="sm" footer={<><Button variant="outline" onClick={() => setNoteFor(null)}>Cancel</Button><Button disabled={note.trim().length < 3} onClick={async () => { await update(noteFor!.id, { note: note.trim() }, "Note added"); setNoteFor(null); }}>Save note</Button></>}>
        <Field label="Note" hint="Visible to safeguarding leads only. Avoid copying the child's personal details."><Textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        {!!noteFor?.timeline.length && (
          <ol className="mt-4 space-y-2 border-t border-ink-100 pt-3 text-xs text-ink-500">
            {noteFor.timeline.slice(-5).map((t, i) => <li key={i}><span className="tabular-nums">{t.at.slice(0, 16).replace("T", " ")}</span> · {t.actor} · {t.action}{t.note ? ` — ${t.note}` : ""}</li>)}
          </ol>
        )}
      </Modal>
    </Card>
  );
}

// ───────── Verification
export function AdminVerification() {
  const [tab, setTab] = useState<"founders" | "businesses" | "mentors">("founders");
  const [review, setReview] = useState<{ id: string; label: string; kind: string; status: VerificationStatus } | null>(null);
  const [note, setNote] = useState("");
  const q = useApi<VerificationRow[]>(`/admin/verification/${tab}`);
  const statusTone = (v: VerificationStatus) => (v === "verified" ? "green" : v === "rejected" ? "red" : v === "not_submitted" ? "neutral" : "amber") as "green";
  const sorted = [...(q.data ?? [])].sort((a, b) => Number(a.status === "verified") - Number(b.status === "verified"));
  const decide = async (status: VerificationStatus) => {
    const r = review!;
    if ((await adminActions.decideVerification(r.kind as "founders", r.id, status, note)).ok) {
      toast(`${r.label}: ${verificationLabels[status]}`, "Decision logged in audit trail.");
      setReview(null);
      setNote("");
      void q.reload();
    }
  };
  return (
    <>
      <PageHeader title="Verification" description="A verified badge appears only after an authorised admin approves. Every decision is audit-logged." />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "founders", label: "Founder identity" }, { value: "businesses", label: "Businesses" }, { value: "mentors", label: "Mentors" }]} />
      <div className="mt-6">
        <Loadable q={q}>
          {() => (
            <Card>
              <Table head={["Applicant", "Submitted", "Documents", "Status", ""]}>
                {sorted.map((r) => (
                  <tr key={r.id}>
                    <Td><span className="flex items-center gap-2.5">{tab === "businesses" ? <Logo name={r.label} size={30} /> : <Avatar name={r.label} size={30} />}<span><span className="block font-medium">{r.label}</span><span className="block text-xs text-ink-500">{r.sub}</span></span></span></Td>
                    <Td className="text-ink-500">{formatDate(r.date)}</Td>
                    <Td className="text-ink-500"><FileText className="mr-1 inline size-3.5" />{r.docs}</Td>
                    <Td><Badge tone={statusTone(r.status)}>{verificationLabels[r.status]}</Badge></Td>
                    <Td className="text-right"><Button size="sm" variant={r.status === "verified" ? "ghost" : "outline"} onClick={() => setReview({ id: r.id, label: r.label, kind: tab, status: r.status })}>{r.status === "verified" ? "Details" : "Review"}</Button></Td>
                  </tr>
                ))}
              </Table>
              {!sorted.length && <div className="p-5"><EmptyState icon={ShieldCheck} title="Nothing to review" body="New verification requests appear here." /></div>}
            </Card>
          )}
        </Loadable>
      </div>
      <Modal open={!!review} onClose={() => setReview(null)} title={`Review: ${review?.label}`} description={`Current status: ${review ? verificationLabels[review.status] : ""}`} size="lg"
        footer={<><Button variant="outline" onClick={() => decide("more_info")}>Request more info</Button><Button variant="danger" onClick={() => decide("rejected")}><X className="size-4" /> Reject</Button><Button onClick={() => decide("verified")}><Check className="size-4" /> Approve & verify</Button></>}>
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {["Document 1", "Document 2"].map((d) => (
              <div key={d} className="flex h-36 flex-col items-center justify-center rounded-xl border border-dashed border-ink-300 bg-ink-50 text-sm text-ink-500"><Lock className="size-5" /><span className="mt-2">{d} · encrypted storage</span><span className="text-xs">Document storage is not connected yet</span></div>
            ))}
          </div>
          <Field label="Reviewer note (internal)"><Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reason for decision — stored in audit log" /></Field>
          <Alert tone="info">Approving confirms documents were reviewed. It does not certify legal status or financial credibility.</Alert>
        </div>
      </Modal>
    </>
  );
}

// ───────── Campus management
export function AdminCampus() {
  const { clubs, institutions } = useCatalog();
  const [tab, setTab] = useState<"applications" | "clubs" | "institutions">("applications");
  const q = useApi<CampusAppRow[]>("/admin/campus-applications");
  const apps = q.data ?? [];
  const tone = (st: string) => (st === "Approved" ? "green" : st === "Rejected" ? "red" : st === "Submitted" ? "blue" : "amber") as "green";
  const decide = async (id: string, status: CampusAppRow["status"], msg: string, body?: string) => {
    if ((await adminActions.decideCampus(id, status)).ok) {
      toast(msg, body);
      void q.reload();
    }
  };
  return (
    <>
      <PageHeader title="Campus management" description="Review club applications, manage institutions and clubs." />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "applications", label: "Applications", count: apps.length }, { value: "clubs", label: "Clubs", count: clubs.length }, { value: "institutions", label: "Institutions", count: institutions.length }]} />
      <div className="mt-6 space-y-4">
        {tab === "applications" && (
          <Loadable q={q}>
            {() =>
              apps.length ? (
                <div className="space-y-4">
                  {apps.map((a) => (
                    <Card key={a.id} className="p-5">
                      <div className="flex flex-col gap-4 md:flex-row md:items-start">
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{a.clubName}</p><Badge tone={tone(a.status)}>{a.status}</Badge>{a.minorsInvolved && <Badge tone="red"><ShieldCheck className="size-3" /> Safeguarding review</Badge>}</div>
                          <p className="text-sm text-ink-500">{a.institution} · {a.type} · {placeLabel(a.districtId)} · submitted {formatDate(a.created)}</p>
                          <p className="mt-3 text-sm text-ink-700">“{a.motivation}”</p>
                          <p className="mt-2 text-xs text-ink-500">Organiser: {a.organiser} · Faculty advisor: {a.advisor}</p>
                        </div>
                        {!["Approved", "Rejected"].includes(a.status) && (
                          <div className="flex flex-wrap gap-2">
                            {a.status === "Submitted" && <Button size="sm" variant="outline" onClick={() => decide(a.id, "Under review", "Moved to Under review")}>Start review</Button>}
                            <Button size="sm" variant="outline" onClick={() => decide(a.id, "More information required", "More information requested")}>Request info</Button>
                            <Button size="sm" variant="danger" onClick={() => decide(a.id, "Rejected", "Application rejected")}>Reject</Button>
                            <Button size="sm" onClick={() => decide(a.id, "Approved", "Club approved", "The club dashboard has been provisioned.")}>Approve</Button>
                          </div>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                <EmptyState icon={School} title="No applications" body="New campus applications appear here." />
              )
            }
          </Loadable>
        )}
        {tab === "clubs" && (
          <Card>
            <Table head={["Club", "Institution", "Members", "Markets", "Faculty advisor"]}>
              {clubs.map((c) => { const i = institutions.find((x) => x.id === c.institutionId); return <tr key={c.id}><Td className="font-medium">{c.name}</Td><Td className="text-ink-500">{i?.name}</Td><Td className="tabular-nums">{c.members}</Td><Td className="tabular-nums">{c.marketsHeld}</Td><Td>{c.facultyAdvisor}</Td></tr>; })}
            </Table>
          </Card>
        )}
        {tab === "institutions" && (
          <Card>
            <Table head={["Institution", "Type", "Location", "Club status"]}>
              {institutions.map((i) => <tr key={i.id}><Td className="font-medium">{i.name}</Td><Td>{i.type}</Td><Td className="text-ink-500">{placeLabel(i.districtId)}</Td><Td><Badge tone={i.clubStatus === "active" ? "green" : i.clubStatus === "pending" ? "amber" : "neutral"}>{i.clubStatus}</Badge></Td></tr>)}
            </Table>
          </Card>
        )}
      </div>
    </>
  );
}

// ───────── Events
export function AdminEvents() {
  const { events: published } = useCatalog();
  const [create, setCreate] = useState(false);
  const [manage, setManage] = useState<AdminEvent | null>(null);
  const [f, setF] = useState({ title: "", type: "Startup Meetup", date: "2027-01-20", capacity: "100" });
  const q = useApi<AdminEvent[]>("/admin/events");
  const parts = useApi<Participants>(manage ? `/admin/events/${manage.id}/participants` : null);
  const types = [...new Set([...published.map((e) => e.type), "Startup Meetup", "CEO Roundtable", "Innovation Festival"])];
  return (
    <>
      <PageHeader title="Events" description="Create events, manage registrations and record attendance." actions={<Button onClick={() => setCreate(true)}><Plus className="size-4" /> Create event</Button>} />
      <Loadable q={q}>
        {(events) => (
          <Card>
            <Table head={["Event", "Date", "Type", "Registrations", ""]}>
              {events.map((e) => (
                <tr key={e.id}>
                  <Td><Link href={`/events/${e.slug}`} className="font-medium hover:text-brand-800">{e.title}</Link><p className="text-xs text-ink-500">{e.organizer}{e.status !== "Published" && ` · ${e.status}`}</p></Td>
                  <Td className="whitespace-nowrap text-ink-500">{formatDate(e.date)}</Td><Td>{e.type}</Td>
                  <Td><div className="w-32"><div className="flex justify-between text-xs"><span className="tabular-nums">{e.registered}</span><span className="text-ink-400">/{e.capacity}</span></div><div className="mt-1 h-1.5 rounded-full bg-ink-100"><div className="h-1.5 rounded-full bg-brand-600" style={{ width: `${Math.min(100, (e.registered / Math.max(1, e.capacity)) * 100)}%` }} /></div></div></Td>
                  <Td className="text-right"><Button size="sm" variant="outline" onClick={() => setManage(e)}>Participants</Button></Td>
                </tr>
              ))}
            </Table>
          </Card>
        )}
      </Loadable>
      <Modal open={create} onClose={() => setCreate(false)} title="Create event" footer={<><Button variant="outline" onClick={() => setCreate(false)}>Cancel</Button><Button disabled={f.title.trim().length < 5} onClick={async () => { if ((await adminActions.createEvent({ title: f.title.trim(), type: f.type, date: f.date, capacity: Math.max(1, Number(f.capacity) || 1), status: "Draft" })).ok) { setCreate(false); setF({ ...f, title: "" }); toast("Event saved as draft", "Publish it from the events list when details are final."); void q.reload(); } }}>Save draft</Button></>}>
        <div className="space-y-4">
          <Field label="Title"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Type"><Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{types.map((t) => <option key={t}>{t}</option>)}</Select></Field>
            <Field label="Date"><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
            <Field label="Capacity"><Input type="number" value={f.capacity} onChange={(e) => setF({ ...f, capacity: e.target.value })} /></Field>
          </div>
        </div>
      </Modal>
      <Modal open={!!manage} onClose={() => setManage(null)} title={manage?.title ?? ""} description={`Registered on the platform: ${parts.data?.participants.length ?? 0}${parts.data?.event.registeredBase ? ` · ${parts.data.event.registeredBase} recorded before online registration` : ""} · attendance tracking`} size="lg" footer={<Button variant="outline" disabled={!parts.data} onClick={() => downloadRowsCSV(`${manage?.slug}-participants.csv`, [["Name", "Status", "Team", "Ticket", "Checked in"], ...(parts.data?.participants ?? []).map((a) => [a.name, a.status, a.team ?? "", a.ticketCode, a.attended ? "Yes" : "No"])])}><Download className="size-4" /> Export list</Button>}>
        <Loadable q={parts} rows={3}>
          {(d) =>
            d.participants.length ? (
              <ul className="divide-y divide-ink-100">
                {d.participants.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 py-2.5"><Avatar name={a.name} size={30} /><span className="flex-1 text-sm">{a.name}<span className="ml-2 text-xs text-ink-500">{a.ticketCode}{a.status === "Waitlisted" && " · waitlisted"}</span></span>
                    {a.attended ? <Badge tone="green">Checked in</Badge> : a.status === "Registered" ? <Button size="sm" variant="outline" onClick={async () => { if ((await adminActions.markAttendance(d.event.id, a.id)).ok) { toast("Attendance recorded", "Certificate unlocked for the participant."); void parts.reload(); } }}>Mark attended</Button> : <Badge>{a.status}</Badge>}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={CalendarDays} title="No online registrations yet" body="Members who register on the platform appear here." />
            )
          }
        </Loadable>
      </Modal>
    </>
  );
}

// ───────── Awards & jury
export function AdminAwards() {
  const { awardCategories, awardEdition } = useCatalog();
  const q = useApi<NominationRow[]>("/admin/awards/nominations");
  const all = q.data ?? [];
  const [cat, setCat] = useState("");
  const list = all.filter((n) => !cat || n.categoryId === cat);
  const byCat = awardCategories.map((c) => ({ label: c.name.replace("Best ", ""), value: all.filter((n) => n.categoryId === c.id).length })).filter((x) => x.value);
  const jq = useApi<JuryData>("/admin/jury");
  const done = jq.data?.jury.reduce((a, j) => a + j.completed, 0) ?? 0;
  const total = jq.data?.jury.reduce((a, j) => a + j.assigned, 0) ?? 0;
  return (
    <>
      <PageHeader title={`Awards ${awardEdition.year}`} description="Nominations, eligibility, verification and results." actions={<><Button variant="outline" href="/jury"><Gavel className="size-4" /> Jury</Button><Button variant="outline" onClick={() => downloadRowsCSV("ysb-nominations.csv", [["Business", "Category", "Status", "Submitted"], ...all.map((n) => [n.business, n.category, n.status, n.submitted])])}><Download className="size-4" /> Export</Button></>} />
      <Loadable q={q}>
        {() => (
          <>
            <div className="grid gap-4 sm:grid-cols-4">
              <Stat label="Nominations" value={all.length} icon={Trophy} />
              <Stat label="Eligibility check" value={all.filter((n) => n.status === "Eligibility check").length} icon={ShieldCheck} />
              <Stat label="Under review" value={all.filter((n) => n.status === "Under review").length} icon={Eye} />
              <Stat label="Categories" value={awardCategories.length} icon={Activity} />
            </div>
            <Card className="mt-6"><CardHeader title="Nominations by category" /><div className="p-5"><HBarList data={byCat} /></div></Card>
            <div className="mt-6 flex justify-end"><Select value={cat} onChange={(e) => setCat(e.target.value)} className="w-64" aria-label="Category"><option value="">All categories</option>{awardCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></div>
            <Card className="mt-3">
              <Table head={["Venture", "Category", "Submitted", "Jury", "Status"]}>
                {list.map((n) => (
                  <tr key={n.id}><Td className="font-medium">{n.business}{n.isNew && <Badge tone="blue" className="ml-2">New</Badge>}</Td><Td>{n.category}</Td><Td className="text-ink-500">{formatDate(n.submitted)}</Td><Td className="text-ink-500">{n.jury.length ? n.jury.map((j) => j.split(" ").slice(-1)[0]).join(", ") : "Unassigned"}</Td>
                    <Td><Badge tone={n.status === "Under review" ? "blue" : "amber"}>{n.status}</Badge></Td></tr>
                ))}
              </Table>
            </Card>
          </>
        )}
      </Loadable>
      <Alert tone="info" className="mt-6" title="Results publishing is locked">Finalists can be published only after all jury evaluations are submitted ({done} of {total} complete).</Alert>
    </>
  );
}

export function AdminJury() {
  const q = useApi<JuryData>("/admin/jury");
  const [assign, setAssign] = useState(false);
  const [sel, setSel] = useState({ jury: "", nomination: "" });
  const [view, setView] = useState<string | null>(null);
  const scored = q.data?.evaluations.find((n) => n.id === view);
  return (
    <>
      <PageHeader title="Jury management" description="Jury members see only their assigned nominations. Submitted scores are locked." actions={<Button onClick={() => { setSel({ jury: q.data?.jury[0]?.id ?? "", nomination: q.data?.nominations[0]?.id ?? "" }); setAssign(true); }} disabled={!q.data}><Plus className="size-4" /> Assign nomination</Button>} />
      <Loadable q={q}>
        {(d) => (
          <>
            <div className="grid gap-4 md:grid-cols-3">
              {d.jury.map((j) => (
                <Card key={j.id} className="p-5">
                  <div className="flex items-center gap-3"><Avatar name={j.name} size={40} /><div><p className="font-medium">{j.name}</p><p className="text-xs text-ink-500">{j.expertise}</p></div></div>
                  <div className="mt-4 flex justify-between text-sm"><span className="text-ink-500">Evaluations</span><span className="font-medium tabular-nums">{j.completed}/{j.assigned}</span></div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-ink-100"><div className="h-1.5 rounded-full bg-brand-600" style={{ width: `${j.assigned ? (j.completed / j.assigned) * 100 : 0}%` }} /></div>
                  <p className="mt-3 text-xs text-ink-500">Conflict of interest: {j.coi}</p>
                </Card>
              ))}
            </div>
            <Card className="mt-6">
              <CardHeader title="Submitted evaluations" />
              <Table head={["Nomination", "Category", "Jury", "Total", ""]}>
                {d.evaluations.map((n) => <tr key={n.id}><Td className="font-medium">{n.business}{n.corrected && <Badge tone="amber" className="ml-2">Corrected</Badge>}</Td><Td>{n.category}</Td><Td>{n.jury}</Td><Td className="tabular-nums">{n.total}/{n.max}</Td><Td className="text-right"><Button size="sm" variant="ghost" onClick={() => setView(n.id)}><Lock className="size-3.5" /> View (locked)</Button></Td></tr>)}
              </Table>
            </Card>
            <p className="mt-4 text-xs text-ink-500">{d.juryAuditEntries} jury-related entries in the audit log.</p>
          </>
        )}
      </Loadable>
      <Modal open={assign} onClose={() => setAssign(false)} title="Assign nomination to jury" footer={<><Button variant="outline" onClick={() => setAssign(false)}>Cancel</Button><Button disabled={!sel.jury || !sel.nomination} onClick={async () => { if ((await adminActions.assignJury(sel.jury, sel.nomination)).ok) { setAssign(false); toast("Jury assigned", "Logged in audit trail. Jury member must confirm no conflict of interest."); void q.reload(); } }}>Assign</Button></>}>
        <div className="space-y-4">
          <Field label="Nomination"><Select value={sel.nomination} onChange={(e) => setSel({ ...sel, nomination: e.target.value })}>{q.data?.nominations.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}</Select></Field>
          <Field label="Jury member"><Select value={sel.jury} onChange={(e) => setSel({ ...sel, jury: e.target.value })}>{q.data?.jury.map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}</Select></Field>
        </div>
      </Modal>
      <Modal open={!!scored} onClose={() => setView(null)} title={`Scores — ${scored?.business ?? ""}`} description="Read-only. Corrections require a logged reason and second-admin approval.">
        {scored && <ul className="divide-y divide-ink-100">{Object.entries(scored.scores).map(([k, v]) => <li key={k} className="flex justify-between py-2.5 text-sm"><span>{k}</span><span className="font-medium tabular-nums">{v}/10</span></li>)}</ul>}
      </Modal>
    </>
  );
}

// ───────── Mentors
export function AdminMentors() {
  const q = useApi<MentorsAdmin>("/admin/mentors");
  return (
    <>
      <PageHeader title="Mentors" description="Mentor roster, availability and mentorship activity." />
      <Loadable q={q}>
        {(d) => (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <Stat label="Mentors" value={d.mentors.length} icon={HeartHandshake} />
              <Stat label="Accepting requests" value={d.mentors.filter((m) => m.availability === "open").length} icon={Check} />
              <Stat label="Open requests" value={d.openRequests} icon={MessageSquareWarning} />
            </div>
            <Card className="mt-6">
              <Table head={["Mentor", "Expertise", "Availability", "Sessions", "Verified"]}>
                {d.mentors.map((m) => <tr key={m.id}><Td><Link href={`/mentors/${m.slug}`} className="flex items-center gap-2.5"><Avatar name={m.name} size={30} /><span className="font-medium">{m.name}</span></Link></Td><Td className="text-ink-500">{m.expertise.slice(0, 2).join(", ")}</Td><Td><Badge tone={m.availability === "open" ? "green" : m.availability === "limited" ? "amber" : "neutral"}>{m.availability}</Badge></Td><Td className="tabular-nums">{m.sessions}</Td><Td>{m.verified ? <VerificationBadge status="verified" /> : <Badge tone="amber">Pending</Badge>}</Td></tr>)}
              </Table>
            </Card>
          </>
        )}
      </Loadable>
    </>
  );
}

// ───────── Reports & analytics
const reportsList: [string, string, string, string][] = [
  ["Monthly activity", "Live", "Members, founders, businesses, clubs by division", "division-summary"],
  ["Quarterly activity", "Live", "Programme delivery by division", "division-summary"],
  ["Annual impact", "Live", "Impact metrics for partners & donors", "division-summary"],
  ["Campus performance", "Live", "Club membership, markets, reports submitted", "campus-performance"],
  ["District performance", "Live", "Participation by district", "district-performance"],
  ["Event performance", "Live", "Registrations, waitlist, attendance", "event-performance"],
  ["Membership growth", "Last 12 months", "New members by role", "membership-growth"],
  ["Founder ecosystem growth", "Live", "Businesses and verification rate by category", "founder-ecosystem-growth"],
];
export function AdminReports() {
  return (
    <>
      <PageHeader title="Reports" description="Generate organisational reports for nonprofit reporting and partners." />
      <Alert tone="info" className="mb-6" title="Live data">Exports are generated on the server from current database records. Each export is recorded in the audit log.</Alert>
      <div className="grid gap-4 md:grid-cols-2">
        {reportsList.map(([t, p, d, key]) => (
          <Card key={t} className="flex items-center gap-4 p-5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><FileText className="size-5" /></span>
            <div className="flex-1"><p className="font-medium">{t} report</p><p className="text-sm text-ink-500">{d} · {p}</p></div>
            <Button size="sm" variant="outline" onClick={() => adminActions.exportCSV(key)}><Download className="size-4" /> CSV</Button>
          </Card>
        ))}
      </div>
    </>
  );
}

export function AdminAnalytics() {
  const q = useApi<Analytics>("/admin/analytics");
  return (
    <>
      <PageHeader title="Analytics" description="Participation across the ecosystem." actions={<DemoNote />} />
      <Loadable q={q} rows={6}>
        {(a) => (
          <>
            <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
              <Stat label="Active members (30d)" value={fmt(a.active30)} icon={Activity} />
              <Stat label="Districts reached" value={`${a.districtsReached} / 64`} icon={Users} />
              <Stat label="Event attendance rate" value={a.attendanceRate === null ? "—" : `${a.attendanceRate}%`} icon={CalendarDays} />
              <Stat label="Opportunities published" value={a.opportunities} icon={Trophy} />
            </div>
            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <Card><CardHeader title="Registrations by month" /><div className="p-5"><BarChart data={a.registrationsByMonth} highlight={a.registrationsByMonth[a.registrationsByMonth.length - 1]?.label} /></div></Card>
              <Card><CardHeader title="Top districts by members" /><div className="p-5"><HBarList data={a.topDistricts} /></div></Card>
              <Card><CardHeader title="Businesses by category" /><div className="p-5"><HBarList data={a.businessesByCategory} /></div></Card>
              <Card><CardHeader title="Members by role" /><div className="p-5"><StackBar data={a.membersByRole} /></div></Card>
            </div>
          </>
        )}
      </Loadable>
    </>
  );
}

export function AdminAudit() {
  const [q, setQ] = useState("");
  const data = useApi<AuditRow[]>(`/admin/audit?q=${encodeURIComponent(q)}`);
  const list = data.data ?? [];
  return (
    <>
      <PageHeader title="Audit log" description="Append-only record of administrative decisions. Entries cannot be edited or deleted." actions={<Button variant="outline" onClick={() => downloadRowsCSV("ysb-audit-log.csv", [["Time", "Actor", "Action", "Target"], ...list.map((a) => [a.at, a.actor, a.action, a.target])])}><Download className="size-4" /> Export</Button>} />
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by action, target or actor" className="mb-4 max-w-md" aria-label="Filter audit log" />
      <Loadable q={data}>
        {() => (
          <Card>
            <Table head={["Time", "Actor", "Action", "Target"]}>
              {list.map((a) => <tr key={a.id}><Td className="whitespace-nowrap tabular-nums text-ink-500">{new Date(a.at).toLocaleString("sv-SE", { timeZone: "Asia/Dhaka" }).slice(0, 16)}</Td><Td>{a.actor}</Td><Td className="font-medium">{a.action}</Td><Td className="text-ink-700">{a.target}</Td></tr>)}
            </Table>
          </Card>
        )}
      </Loadable>
    </>
  );
}

export function AdminSettings() {
  const q = useApi<SettingsData>("/admin/settings");
  const f = q.data?.settings;
  const set = (k: keyof NonNullable<typeof f>) => async (v: boolean) => {
    if ((await adminActions.updateSettings({ [k]: v })).ok) {
      toast("Setting saved", "Recorded in audit log.");
      void q.reload();
    }
  };
  return (
    <>
      <PageHeader title="Platform settings" description="Changes are audit-logged." />
      <Loadable q={q}>
        {(d) => (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card><CardHeader title="Membership" /><div className="divide-y divide-ink-100 px-5">
              <Switch checked={d.settings.publicReg} onChange={set("publicReg")} label="Open public registration" />
              <Switch checked={d.settings.schools} onChange={set("schools")} label="Allow school-level (under 18) members" description="Applies guardian consent and privacy-by-default" />
              <Switch checked={d.settings.investorVis} onChange={set("investorVis")} label="Investor discovery" description="Verified businesses can opt in" />
            </div></Card>
            <Card><CardHeader title="Safety & communication" /><div className="divide-y divide-ink-100 px-5">
              <Switch checked={d.settings.messaging} onChange={set("messaging")} label="Direct messaging (beta)" description="Off for MVP. Requires message requests, block/report and rate limits." />
              <Switch checked={d.settings.emailNotif} onChange={set("emailNotif")} label="Email notifications" description={d.integrations.find(([k]) => k.startsWith("Email"))?.[1] === "Configured" ? "Email provider configured" : "Email provider not configured"} />
              <Switch checked={d.settings.twoFA} onChange={set("twoFA")} label="Require 2FA for admins" />
            </div></Card>
            <Card><CardHeader title="Configurable lists" /><div className="space-y-2 p-5 text-sm text-ink-700"><p>Business categories · Award categories · Event types · Verification requirements · Geography (8 divisions, 64 districts)</p><Button variant="outline" size="sm" onClick={() => toast("List editors are a planned CMS feature", undefined, "info")}>Manage lists</Button></div></Card>
            <Card><CardHeader title="Integrations" /><ul className="divide-y divide-ink-100 text-sm">{d.integrations.map(([k, v]) => <li key={k} className="flex justify-between px-5 py-3"><span>{k}</span><Badge tone={/Connected|Configured|Server|Enabled|Sentry|Worker/.test(v) ? "green" : "amber"}>{v}</Badge></li>)}</ul></Card>
          </div>
        )}
      </Loadable>
    </>
  );
}

