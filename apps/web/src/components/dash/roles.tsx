"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  School, Lightbulb, Plus, Trash2, Swords, BookOpen, Award, Download, Inbox, Check, X, CalendarCheck, Users, Store, FileBarChart, Telescope, MapPin, Clock, TrendingUp, Send, UserPlus, CircleDot, ShieldCheck, Building2,
} from "lucide-react";
import {
  districts, divisions, stageLabels, formatDate, formatBDT, daysUntil, placeLabel, districtById, categories, todayISO,
  type Stage,
} from "@ysb/shared";
import { actions, allBusinesses, currentPersona, demoMode, findPerson, isOffline, toast, useCatalog, useDemo, type ClubMember, type MentorReq } from "@/lib/store";
import { cn } from "@/lib/cn";
import { Alert, Avatar, Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, Field, Input, Logo, Modal, Progress, Segmented, Select, Stat, Table, Tabs, Td, Textarea } from "../ui/primitives";
import { BarChart, HBarList, LineChart, StackBar } from "../ui/charts";
import { BusinessCard, EventCard, OpportunityCard, StageBadge, VerificationBadge } from "../ui/domain";
import { PageHeader, RequireRole } from "./shell";

const usePersona = () => useDemo((s) => ({ s, p: currentPersona(s) }));
/** The member's club (from the database), if any. */
const useMyClub = () => {
  const { clubs, institutions, events } = useCatalog();
  const clubId = useDemo((s) => s.me?.clubId);
  const club = clubs.find((c) => c.id === clubId);
  const inst = institutions.find((i) => i.id === club?.institutionId);
  const nextMarket = club ? events.filter((e) => e.organizer === club.name && e.type === "Startup Market" && daysUntil(e.date) >= 0).sort((a, b) => a.date.localeCompare(b.date))[0] : undefined;
  return { club, inst, nextMarket };
};
const monthLabel = () => new Date(todayISO()).toLocaleString("en", { month: "short", year: "numeric", timeZone: "UTC" });
/** Next few mentoring slots, generated from today's date. */
const upcomingSlots = () => [3, 5, 7, 10].map((d, i) => `${new Date(Date.parse(todayISO()) + d * 86400000).toISOString().slice(0, 10)} · ${["7:00 PM", "8:00 PM", "11:00 AM", "6:30 PM"][i]}`);

// ═════════ STUDENT
export function StudentOverview() {
  const { s, p } = usePersona();
  const { learning, events } = useCatalog();
  const { club, nextMarket } = useMyClub();
  const courses = learning.filter((l) => l.lessons);
  const course = courses.find((c) => s.completedLessons.some((x) => x.startsWith(c.slug + ":"))) ?? courses[0];
  const done = course ? s.completedLessons.filter((x) => x.startsWith(course.slug + ":")).length : 0;
  const upcoming = events.filter((e) => daysUntil(e.date) >= 0).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
  return (
    <>
      <PageHeader eyebrow="Student workspace" title={`Hi ${p?.name.split(" ")[0]}`} description={p?.institution} actions={<Button href="/dashboard/ideas"><Lightbulb className="size-4" /> Log a startup idea</Button>} />
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <Stat label="Campus club" value={club ? "Member" : "—"} icon={School} hint={club?.name} />
        <Stat label="Startup ideas" value={s.ideas.length} icon={Lightbulb} />
        <Stat label="Events registered" value={Object.values(s.eventRegs).filter((r) => r.status === "Registered").length} icon={CalendarCheck} />
        <Stat label="Course progress" value={course ? `${Math.round((done / (course.lessons ?? 1)) * 100)}%` : "—"} icon={BookOpen} hint={course?.title} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        {club && (
          <Card>
            <CardHeader title={club.name} description={`${club.members} members · ${club.marketsHeld} Startup Markets`} action={<Link href="/dashboard/club" className="text-sm font-medium text-brand-700">Open club</Link>} />
            <div className="p-5">
              <p className="text-sm font-medium">Next Startup Market</p>
              <p className="text-sm text-ink-500">{nextMarket ? `${formatDate(nextMarket.date)} · ${nextMarket.venue} · ${nextMarket.registered}/${nextMarket.capacity} stalls booked` : "No market scheduled yet"}</p>
              <Button href="/dashboard/club/market" variant="outline" size="sm" className="mt-3">Apply for a stall</Button>
            </div>
          </Card>
        )}
        {course && <Card>
          <CardHeader title="Continue learning" />
          <div className="p-5">
            <p className="font-medium">{course.title}</p>
            <Progress value={(done / (course.lessons ?? 1)) * 100} className="mt-3" />
            <p className="mt-2 text-xs text-ink-500">{done} of {course.lessons} lessons</p>
            <Button href={`/learn/${course.slug}`} size="sm" className="mt-4">Resume</Button>
          </div>
        </Card>}
      </div>
      <h2 className="mt-10 mb-4 text-lg font-semibold">Upcoming events near you</h2>
      <div className="grid gap-5 md:grid-cols-3">{upcoming.map((e) => <EventCard key={e.id} e={e} />)}</div>
    </>
  );
}

export function ClubMemberView() {
  const { p } = usePersona();
  const { club, inst } = useMyClub();
  const isExec = p?.roles.some((r) => r === "club_admin" || r === "faculty") ?? false;
  if (!club || !inst) return <EmptyState icon={School} title="No club yet" body="Join a campus club or start one." action={<Button href="/campus">Find a club</Button>} />;
  return (
    <>
      <PageHeader eyebrow={isExec ? "Institution profile" : "My campus club"} title={club.name} description={`${inst.name} · ${placeLabel(inst.districtId)}`} actions={<Button href={`/campus/${inst.slug}`} variant="outline">Public page</Button>} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Members" value={club.members} icon={Users} />
        <Stat label="Startup Markets held" value={club.marketsHeld} icon={Store} />
        <Stat label="Founded" value={club.founded} icon={CircleDot} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Institution" />
          <dl className="grid grid-cols-2 gap-4 p-5 text-sm">
            <div><dt className="text-ink-500">Type</dt><dd className="font-medium">{inst.type}</dd></div>
            <div><dt className="text-ink-500">Website</dt><dd className="font-medium">{inst.website}</dd></div>
            <div><dt className="text-ink-500">District</dt><dd className="font-medium">{placeLabel(inst.districtId)}</dd></div>
            <div><dt className="text-ink-500">Students</dt><dd className="font-medium">~{inst.students.toLocaleString("en-IN")}</dd></div>
            <div><dt className="text-ink-500">Club status</dt><dd><Badge tone="green">Active · approved</Badge></dd></div>
            <div><dt className="text-ink-500">Faculty advisor</dt><dd className="font-medium">{club.facultyAdvisor}</dd></div>
          </dl>
        </Card>
        <Card>
          <CardHeader title="Executive committee" action={isExec ? <Link href="/dashboard/club/committee" className="text-sm font-medium text-brand-700">Manage</Link> : undefined} />
          <ul className="divide-y divide-ink-100">
            {[["President", club.president], ["Vice President", club.vicePresident], ["General Secretary", club.generalSecretary], ["Faculty Advisor", club.facultyAdvisor]].map(([r, n]) => (
              <li key={r} className="flex items-center gap-3 px-5 py-3"><Avatar name={n} size={32} /><div><p className="text-sm font-medium">{n}</p><p className="text-xs text-ink-500">{r}</p></div></li>
            ))}
          </ul>
        </Card>
      </div>
      <Card className="mt-6">
        <CardHeader title="Club activities" />
        <div className="flex flex-wrap gap-2 p-5">{club.activities.map((a) => <Badge key={a} tone="outline">{a}</Badge>)}</div>
      </Card>
    </>
  );
}

export function IdeasPage() {
  const ideas = useDemo((s) => s.ideas);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: "", problem: "", stage: "Idea" as "Idea" | "Validating" | "Building" });
  const [err, setErr] = useState("");
  return (
    <>
      <PageHeader title="Startup ideas" description="A private notebook for ideas you're exploring. Only you can see these." actions={<Button onClick={() => setOpen(true)}><Plus className="size-4" /> New idea</Button>} />
      {ideas.length ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {ideas.map((i) => (
            <Card key={i.id} className="flex flex-col p-5">
              <div className="flex items-center justify-between"><Badge tone={i.stage === "Building" ? "green" : i.stage === "Validating" ? "blue" : "neutral"}>{i.stage}</Badge><button onClick={() => void actions.removeIdea(i.id).then((r) => r.ok && toast("Idea deleted"))} aria-label="Delete idea" className="text-ink-400 hover:text-red-600"><Trash2 className="size-4" /></button></div>
              <p className="mt-4 font-semibold">{i.title}</p>
              <p className="mt-1 flex-1 text-sm text-ink-500">{i.problem}</p>
              <p className="mt-4 text-xs text-ink-400">Added {formatDate(i.created)}</p>
            </Card>
          ))}
        </div>
      ) : <EmptyState icon={Lightbulb} title="No ideas yet" body="Write down the problem first — the solution can wait." action={<Button onClick={() => setOpen(true)}>Add your first idea</Button>} />}
      <Modal open={open} onClose={() => setOpen(false)} title="New startup idea" footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={async () => { if (f.title.trim().length < 3 || f.problem.trim().length < 15) return setErr("Add a title and describe the problem (15+ characters)."); const r = await actions.addIdea(f); if (!r.ok) return setErr(r.error); setOpen(false); setF({ title: "", problem: "", stage: "Idea" }); setErr(""); toast("Idea saved"); }}>Save idea</Button></>}>
        <div className="space-y-4">
          {err && <Alert tone="error">{err}</Alert>}
          <Field label="Working title"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
          <Field label="What problem does it solve, and for whom?"><Textarea value={f.problem} onChange={(e) => setF({ ...f, problem: e.target.value })} /></Field>
          <Field label="Stage"><Segmented value={f.stage} onChange={(v) => setF({ ...f, stage: v })} options={[{ value: "Idea", label: "Idea" }, { value: "Validating", label: "Validating" }, { value: "Building", label: "Building" }]} /></Field>
        </div>
      </Modal>
    </>
  );
}

export function CompetitionsPage() {
  const { events, opportunities } = useCatalog();
  const comps = events.filter((e) => ["Pitch Competition", "Startup Market", "Campus Startup Day"].includes(e.type));
  const compOpps = opportunities.filter((o) => o.type === "Competition" || o.type === "Pitch event");
  return (
    <>
      <PageHeader title="Competitions & challenges" description="Pitch competitions, campus challenges and the national awards." />
      <div className="grid gap-5 md:grid-cols-3">{comps.map((e) => <EventCard key={e.id} e={e} />)}</div>
      <h2 className="mt-10 mb-4 font-semibold">National programmes</h2>
      <div className="grid gap-5 md:grid-cols-3">{compOpps.map((o) => <OpportunityCard key={o.id} o={o} />)}</div>
    </>
  );
}

export function LearningPage() {
  const done = useDemo((s) => s.completedLessons);
  const { learning } = useCatalog();
  const courses = learning.filter((l) => l.lessons);
  return (
    <>
      <PageHeader title="Learning" description="Your courses and saved resources." actions={<Button href="/learn" variant="outline">Learning Hub</Button>} />
      <div className="grid gap-5 md:grid-cols-2">
        {courses.map((c) => {
          const n = done.filter((d) => d.startsWith(c.slug + ":")).length;
          const pct = Math.round((n / (c.lessons ?? 1)) * 100);
          return (
            <Card key={c.id} className="p-5">
              <Badge tone="green">Course</Badge>
              <p className="mt-3 font-semibold">{c.title}</p>
              <p className="text-sm text-ink-500">{c.summary}</p>
              <div className="mt-4 flex items-center gap-3"><Progress value={pct} /><span className="text-sm font-medium tabular-nums">{pct}%</span></div>
              <Button href={`/learn/${c.slug}`} size="sm" variant={pct ? "primary" : "outline"} className="mt-4">{pct === 100 ? "Review" : pct ? "Continue" : "Start course"}</Button>
            </Card>
          );
        })}
      </div>
    </>
  );
}

function CertInner() {
  const { s, p } = usePersona();
  const { events, learning } = useCatalog();
  const highlight = useSearchParams().get("event");
  const evCerts = events.filter((e) => s.eventRegs[e.slug]?.attended);
  const courseCerts = learning.filter((l) => l.lessons && s.completedLessons.filter((d) => d.startsWith(l.slug + ":")).length === l.lessons);
  const certs = [...evCerts.map((e) => ({ id: e.slug, title: e.title, kind: "Participation", date: e.date })), ...courseCerts.map((c) => ({ id: c.slug, title: c.title, kind: "Course completion", date: s.courseCompletedAt[c.slug] ?? todayISO() }))];
  const [view, setView] = useState<string | null>(highlight);
  const c = certs.find((x) => x.id === view);
  return (
    <>
      <PageHeader title="Certificates" description="Digital certificates for events attended and courses completed." />
      {certs.length ? (
        <div className="grid gap-5 md:grid-cols-3">
          {certs.map((x) => (
            <Card key={x.id} className={cn("p-5", x.id === highlight && "ring-2 ring-brand-600")}>
              <Award className="size-6 text-brand-700" />
              <p className="eyebrow mt-4">{x.kind}</p>
              <p className="mt-1 font-semibold">{x.title}</p>
              <p className="text-sm text-ink-500">{formatDate(x.date)}</p>
              <Button variant="outline" size="sm" className="mt-4" onClick={() => setView(x.id)}>View certificate</Button>
            </Card>
          ))}
        </div>
      ) : <EmptyState icon={Award} title="No certificates yet" body="Attend an event or complete a course to earn one." />}
      <Modal open={!!c} onClose={() => setView(null)} title="Certificate" size="lg" footer={<Button onClick={() => window.print()}><Download className="size-4" /> Print / save as PDF</Button>}>
        {c && (
          <div className="delta-bg rounded-xl border-4 border-double border-brand-700 bg-brand-50 p-10 text-center">
            <p className="eyebrow">Youth Startup Bangladesh</p>
            <p className="mt-4 text-sm text-ink-500">Certificate of {c.kind}</p>
            <p className="mt-6 text-3xl font-semibold tracking-tight">{p?.name}</p>
            <p className="mt-4 text-ink-700">for {c.kind === "Participation" ? "participating in" : "completing"}</p>
            <p className="mt-1 text-lg font-semibold">{c.title}</p>
            <p className="mt-6 text-sm text-ink-500">{formatDate(c.date)} · Certificate ID YSB-{c.id.slice(0, 6).toUpperCase()}-{(p?.id ?? "").slice(-6).toUpperCase()}{isOffline || demoMode ? "-DEMO" : ""}</p>
            {(isOffline || demoMode) && <p className="mt-6 text-xs text-amber-700">Demo certificate — not an official credential.</p>}
          </div>
        )}
      </Modal>
    </>
  );
}
export const CertificatesPage = () => <Suspense><CertInner /></Suspense>;

// ═════════ MENTOR
export function MentorOverview() {
  const { s, p } = usePersona();
  const { mentors } = useCatalog();
  const m = mentors.find((x) => x.id === p?.mentorId);
  const mine = s.mentorship.filter((r) => r.mentorId === p?.mentorId);
  const pending = mine.filter((r) => r.status === "Pending");
  const sched = mine.filter((r) => r.status === "Scheduled");
  const perMonth = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.parse(todayISO()));
    const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - (5 - i), 1));
    const key = x.toISOString().slice(0, 7);
    return { label: x.toLocaleString("en", { month: "short", timeZone: "UTC" }), value: mine.filter((r) => ["Scheduled", "Completed"].includes(r.status) && (r.slot ?? r.created).slice(0, 7) === key).length };
  });
  if (!m || !p) return <EmptyState icon={Users} title="No mentor profile" body="Your mentor profile is being set up." />;
  return (
    <>
      <PageHeader eyebrow="Mentor workspace" title={`Welcome, ${m.name.replace("Dr. ", "").split(" ")[0]}`} description="Thank you for volunteering your time." actions={<Button href="/dashboard/requests"><Inbox className="size-4" /> Review requests ({pending.length})</Button>} />
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <Stat label="Pending requests" value={pending.length} icon={Inbox} />
        <Stat label="Upcoming sessions" value={sched.length} icon={CalendarCheck} />
        <Stat label="Sessions completed" value={m.sessions} icon={Check} />
        <Stat label="Availability" value={<span className="text-lg capitalize">{s.mentorAvailability}</span>} icon={Clock} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Availability" description="Founders only see the Request button when you're accepting." />
          <div className="p-5">
            <Segmented value={s.mentorAvailability} onChange={(v) => void actions.setAvailability(v).then((r) => r.ok && toast("Availability updated"))} options={[{ value: "open", label: "Accepting" }, { value: "limited", label: "Limited" }, { value: "paused", label: "Paused" }]} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Next sessions" action={<Link href="/dashboard/sessions" className="text-sm font-medium text-brand-700">All sessions</Link>} />
          <ul className="divide-y divide-ink-100">{sched.map((r) => <li key={r.id} className="flex items-center gap-3 px-5 py-3"><Avatar name={r.fromName} size={32} /><div className="flex-1"><p className="text-sm font-medium">{r.fromName}</p><p className="text-xs text-ink-500">{r.topic} · {r.slot}</p></div></li>)}{!sched.length && <li className="p-5 text-sm text-ink-500">No sessions scheduled.</li>}</ul>
        </Card>
      </div>
      <Card className="mt-6">
        <CardHeader title="Sessions per month" description="Scheduled and completed on YSB" />
        <div className="p-5"><BarChart data={perMonth} highlight={perMonth[perMonth.length - 1]?.label} /></div>
      </Card>
    </>
  );
}

export function MentorRequestsPage() {
  const { s, p } = usePersona();
  const [tab, setTab] = useState<"Pending" | "Accepted" | "Declined">("Pending");
  const [sched, setSched] = useState<MentorReq | null>(null);
  const slots = upcomingSlots();
  const [slot, setSlot] = useState(slots[0]);
  const mine = s.mentorship.filter((r) => r.mentorId === p?.mentorId);
  const list = mine.filter((r) => (tab === "Accepted" ? ["Accepted", "Scheduled"].includes(r.status) : r.status === tab));
  return (
    <RequireRole roles={["mentor"]}>
      <PageHeader title="Mentorship requests" description="Accept only what you can commit to. Declining is always okay." />
      <Tabs value={tab} onChange={setTab} tabs={(["Pending", "Accepted", "Declined"] as const).map((t) => ({ value: t, label: t, count: mine.filter((r) => (t === "Accepted" ? ["Accepted", "Scheduled"].includes(r.status) : r.status === t)).length }))} />
      <div className="mt-6 space-y-4">
        {list.length ? list.map((r) => {
          const f = findPerson(s, r.fromId);
          return (
            <Card key={r.id} className="p-5">
              <div className="flex flex-col gap-4 md:flex-row md:items-start">
                <Avatar name={r.fromName} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{r.fromName} {f?.slug && <Link href={`/founders/${f.slug}`} className="ml-1 text-sm font-normal text-brand-700 hover:underline">view profile</Link>}</p>
                  <p className="text-sm text-ink-500">{f?.headline} · requested {formatDate(r.created)}</p>
                  <Badge tone="outline" className="mt-3">{r.topic}</Badge>
                  <p className="mt-3 text-sm leading-relaxed text-ink-700">“{r.message}”</p>
                  {r.slot && <p className="mt-2 text-sm font-medium text-brand-700">Scheduled: {r.slot}</p>}
                </div>
                {r.status === "Pending" && (
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => { setSched(r); }}><Check className="size-4" /> Accept</Button>
                    <Button size="sm" variant="outline" onClick={() => void actions.setMentorship(r.id, "Declined").then((x) => x.ok && toast("Request declined", "The founder is notified politely."))}><X className="size-4" /> Decline</Button>
                  </div>
                )}
              </div>
            </Card>
          );
        }) : <EmptyState icon={Inbox} title={`No ${tab.toLowerCase()} requests`} body="New requests will appear here." />}
      </div>
      <Modal open={!!sched} onClose={() => setSched(null)} title={`Schedule with ${sched?.fromName}`} description="Propose a slot. Sessions run on YSB's approved video channel." footer={<><Button variant="outline" onClick={() => setSched(null)}>Cancel</Button><Button onClick={async () => { const r = await actions.setMentorship(sched!.id, "Scheduled", slot); if (!r.ok) return; setSched(null); toast("Session scheduled", slot); }}>Accept & schedule</Button></>}>
        <Field label="Proposed slot"><Select value={slot} onChange={(e) => setSlot(e.target.value)}>{slots.map((x) => <option key={x}>{x}</option>)}</Select></Field>
      </Modal>
    </RequireRole>
  );
}

export function MentorSessionsPage() {
  const { s, p } = usePersona();
  const list = s.mentorship.filter((r) => r.mentorId === p?.mentorId && ["Scheduled", "Completed"].includes(r.status));
  return (
    <RequireRole roles={["mentor"]}>
      <PageHeader title="Sessions" description="Scheduled and completed mentorship sessions." />
      <Card>
        {list.length ? (
          <Table head={["Mentee", "Topic", "When", "Status", ""]}>
            {list.map((r) => (
              <tr key={r.id}>
                <Td><span className="flex items-center gap-2"><Avatar name={r.fromName} size={28} />{r.fromName}</span></Td>
                <Td>{r.topic}</Td><Td className="text-ink-500">{r.slot}</Td>
                <Td><Badge tone={r.status === "Completed" ? "neutral" : "green"}>{r.status}</Badge></Td>
                <Td className="text-right">{r.status === "Scheduled" && <Button size="sm" variant="outline" onClick={() => void actions.setMentorship(r.id, "Completed").then((x) => x.ok && toast("Session marked complete", "The mentee is invited to leave feedback."))}>Mark complete</Button>}</Td>
              </tr>
            ))}
          </Table>
        ) : <div className="p-5"><EmptyState icon={CalendarCheck} title="No sessions" body="Accepted requests become sessions." /></div>}
      </Card>
    </RequireRole>
  );
}

export function ExpertisePage() {
  const { p } = usePersona();
  const { mentors } = useCatalog();
  const m = mentors.find((x) => x.id === p?.mentorId);
  const [exp, setExp] = useState(m?.expertise.join(", ") ?? "");
  const [topics, setTopics] = useState(m?.topics.join(", ") ?? "");
  const [stages, setStages] = useState<Stage[]>(m?.preferredStages ?? []);
  if (!m) return <EmptyState icon={Users} title="No mentor profile" body={demoMode ? "Switch to a mentor demo account." : "Your mentor profile is being set up."} />;
  return (
    <RequireRole roles={["mentor"]}>
      <PageHeader title="Public profile & expertise" description="What founders see when choosing a mentor." actions={<Button href={`/mentors/${m.slug}`} variant="outline">View public profile</Button>} />
      <Card>
        <div className="space-y-5 p-6">
          <div className="flex items-center gap-4"><Avatar name={m.name} size={56} /><div><p className="font-semibold">{m.name}</p><p className="text-sm text-ink-500">{m.title} · {m.org}</p></div><span className="ml-auto"><VerificationBadge status={m.verified ? "verified" : "pending"} /></span></div>
          <Field label="Expertise" hint="Comma separated"><Input value={exp} onChange={(e) => setExp(e.target.value)} /></Field>
          <Field label="Mentorship topics" hint="Founders pick one of these when requesting"><Input value={topics} onChange={(e) => setTopics(e.target.value)} /></Field>
          <Field label="Preferred mentee stage">
            <div className="flex flex-wrap gap-2">
              {(Object.keys(stageLabels) as Stage[]).map((st) => { const on = stages.includes(st); return <button key={st} onClick={() => setStages((x) => (on ? x.filter((y) => y !== st) : [...x, st]))} className={cn("rounded-full border px-3 py-1 text-sm", on ? "border-brand-600 bg-brand-600 text-white" : "border-ink-200")}>{stageLabels[st]}</button>; })}
            </div>
          </Field>
        </div>
        <div className="flex justify-end border-t border-ink-100 px-6 py-3"><Button onClick={() => { const split = (v: string) => v.split(",").map((x) => x.trim()).filter(Boolean); void actions.updateMentorProfile({ expertise: split(exp), topics: split(topics), preferredStages: stages }).then((r) => r.ok && toast("Profile saved", "Founders see the changes on your public profile.")); }}>Save</Button></div>
      </Card>
    </RequireRole>
  );
}

// ═════════ INVESTOR
export function InvestorOverview() {
  const { s } = usePersona();
  const { events } = useCatalog();
  const biz = allBusinesses(s).filter((b) => b.verification === "verified");
  const nextConnect = events.filter((e) => e.type === "Investor Connect" && daysUntil(e.date) >= 0).sort((a, b) => a.date.localeCompare(b.date))[0];
  const byStage = (["pre_seed", "seed", "early", "growth"] as Stage[]).map((st) => ({ label: stageLabels[st], value: biz.filter((b) => b.stage === st).length }));
  return (
    <>
      <PageHeader eyebrow="Investor workspace" title="Deal discovery" description="Verified ventures that have opted into investor visibility. Contact happens through approved platform workflows only." actions={<Button href="/dashboard/discover"><Telescope className="size-4" /> Discover startups</Button>} />
      <Alert tone="info" className="mb-6" title="Investor conduct">YSB does not broker investment or guarantee outcomes. Private founder information is shared only with the founder&apos;s consent.</Alert>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Verified ventures" value={biz.length} icon={ShieldCheck} />
        <Stat label="Raising (self-reported)" value={biz.filter((b) => ["pre_seed", "seed"].includes(b.stage)).length} icon={TrendingUp} />
        <Stat label="Next Investor Connect" value={nextConnect ? formatDate(nextConnect.date, "en", false) : "—"} icon={CalendarCheck} hint={nextConnect ? `${nextConnect.mode} office hours` : "None scheduled"} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card><CardHeader title="Verified ventures by stage" /><div className="p-5"><HBarList data={byStage} /></div></Card>
        <Card><CardHeader title="By sector" /><div className="p-5"><StackBar data={[...new Set(biz.map((b) => b.category))].slice(0, 5).map((c) => ({ label: c, value: biz.filter((b) => b.category === c).length }))} /></div></Card>
      </div>
    </>
  );
}

export function DiscoverPage() {
  const { s } = usePersona();
  const [stage, setStage] = useState("");
  const [cat, setCat] = useState("");
  const [intro, setIntro] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const list = allBusinesses(s).filter((b) => b.verification === "verified" && (!stage || b.stage === stage) && (!cat || b.category === cat));
  const b = list.find((x) => x.id === intro);
  return (
    <RequireRole roles={["investor"]}>
      <PageHeader title="Discover startups" description="Only verified businesses are shown." />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Select value={stage} onChange={(e) => setStage(e.target.value)} aria-label="Stage"><option value="">All stages</option>{Object.entries(stageLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category"><option value="">All categories</option>{categories.map((c) => <option key={c}>{c}</option>)}</Select>
      </div>
      <Card>
        <Table head={["Venture", "Category", "Stage", "Location", ""]}>
          {list.map((x) => (
            <tr key={x.id}>
              <Td><Link href={`/startups/${x.slug}`} className="flex items-center gap-3"><Logo name={x.name} size={32} /><span><span className="block font-medium">{x.name}</span><span className="block text-xs text-ink-500">{x.tagline}</span></span></Link></Td>
              <Td>{x.category}</Td><Td><StageBadge stage={x.stage} /></Td><Td className="text-ink-500">{placeLabel(x.districtId)}</Td>
              <Td className="text-right"><Button size="sm" variant="outline" onClick={() => setIntro(x.id)}><Send className="size-4" /> Request intro</Button></Td>
            </tr>
          ))}
        </Table>
      </Card>
      <Modal open={!!b} onClose={() => setIntro(null)} title={`Request an introduction to ${b?.name}`} description="The founders decide whether to accept. Your details are shared only if they do." footer={<><Button variant="outline" onClick={() => setIntro(null)}>Cancel</Button><Button disabled={note.trim().length < 20} onClick={async () => { const r = await actions.requestIntro(b!.id, note.trim()); if (!r.ok) return; setIntro(null); setNote(""); toast("Intro request sent", "The founders decide whether to accept."); }}>Send request</Button></>}>
        <Field label="Why are you interested?" hint="20+ characters"><Textarea value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </Modal>
    </RequireRole>
  );
}

// ═════════ CLUB ADMIN / FACULTY / AMBASSADOR
export function ClubOverview() {
  const { s } = usePersona();
  const { club } = useMyClub();
  const pending = s.members.filter((m) => m.status === "Pending").length;
  const marketPending = s.market.filter((m) => m.status === "Applied").length;
  const sales = s.market.reduce((a, m) => a + (m.sales ?? 0), 0);
  const isFaculty = s.activeRole === "faculty";
  const draftReports = s.reports.filter((r) => r.status === "Draft").length;
  if (!club) return <EmptyState icon={School} title="No club linked" body="Your account isn't linked to a campus club yet." action={<Button href="/campus">Find a club</Button>} />;
  return (
    <>
      <PageHeader eyebrow={isFaculty ? "Faculty advisor" : s.activeRole === "ambassador" ? "Campus ambassador" : "Club executive"} title={club.name} description="Members, Startup Market and reporting in one place." actions={<Button href="/dashboard/club/market"><Store className="size-4" /> Startup Market</Button>} />
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <Stat label="Active members" value={club.members} icon={Users} hint={s.clubGrowth.length > 1 ? `${club.members - s.clubGrowth[s.clubGrowth.length - 2].value >= 0 ? "+" : ""}${club.members - s.clubGrowth[s.clubGrowth.length - 2].value} this month` : undefined} />
        <Stat label="Pending member approvals" value={pending} icon={UserPlus} />
        <Stat label="Market applications" value={marketPending} icon={Store} />
        <Stat label="Current market sales" value={formatBDT(sales)} icon={TrendingUp} />
      </div>
      {isFaculty && <Alert tone="info" className="mt-6" title="Approvals waiting">{marketPending} Startup Market applications and {draftReports} activity report{draftReports === 1 ? "" : "s"} need your review.</Alert>}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card><CardHeader title="Membership growth" description="Active members, last 6 months" /><div className="p-5"><LineChart data={s.clubGrowth} /></div></Card>
        <Card><CardHeader title="Startup Market sales by venture" /><div className="p-5"><HBarList data={s.market.filter((m) => m.sales).map((m) => ({ label: m.venture, value: m.sales! }))} format={(n) => formatBDT(n)} /></div></Card>
      </div>
    </>
  );
}

export function MembersPage() {
  const { s } = usePersona();
  const [tab, setTab] = useState<"Active" | "Pending" | "Alumni">("Active");
  const [q, setQ] = useState("");
  const [add, setAdd] = useState(false);
  const [rm, setRm] = useState<ClubMember | null>(null);
  const [f, setF] = useState({ name: "", dept: "", year: "1st" });
  const list = s.members.filter((m) => m.status === tab && (!q || m.name.toLowerCase().includes(q.toLowerCase())));
  return (
    <RequireRole roles={["club_admin", "faculty", "ambassador"]}>
      <PageHeader title="Members" description="Member details are visible only to club executives and the faculty advisor." actions={<Button onClick={() => setAdd(true)}><UserPlus className="size-4" /> Add member</Button>} />
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <Tabs value={tab} onChange={setTab} tabs={(["Active", "Pending", "Alumni"] as const).map((t) => ({ value: t, label: t, count: s.members.filter((m) => m.status === t).length }))} className="flex-1" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search members" className="md:w-64" aria-label="Search members" />
      </div>
      <Card className="mt-6">
        {list.length ? (
          <Table head={["Member", "Department", "Year", "Role", ""]}>
            {list.map((m) => (
              <tr key={m.id}>
                <Td><span className="flex items-center gap-2.5"><Avatar name={m.name} size={30} /><span className="font-medium">{m.name}</span></span></Td>
                <Td>{m.dept}</Td><Td>{m.year}</Td><Td>{m.role ? <Badge tone="green">{m.role}</Badge> : <span className="text-ink-400">Member</span>}</Td>
                <Td className="text-right">
                  {m.status === "Pending" ? (
                    <span className="flex justify-end gap-2"><Button size="sm" onClick={() => void actions.setMember(m.id, "Active").then((r) => r.ok && toast(`${m.name} approved`))}>Approve</Button><Button size="sm" variant="outline" onClick={() => void actions.removeMember(m.id).then((r) => r.ok && toast("Application declined"))}>Decline</Button></span>
                  ) : !m.role && <Button size="sm" variant="ghost" onClick={() => setRm(m)}>Remove</Button>}
                </Td>
              </tr>
            ))}
          </Table>
        ) : <div className="p-5"><EmptyState icon={Users} title={`No ${tab.toLowerCase()} members`} body="Members who join through the campus page appear here." /></div>}
      </Card>
      <Modal open={add} onClose={() => setAdd(false)} title="Add member" footer={<><Button variant="outline" onClick={() => setAdd(false)}>Cancel</Button><Button disabled={f.name.trim().length < 2 || !f.dept.trim()} onClick={async () => { const r = await actions.addMember({ ...f, status: "Active" }); if (!r.ok) return; setAdd(false); setF({ name: "", dept: "", year: "1st" }); toast("Member added"); }}>Add</Button></>}>
        <div className="space-y-4">
          <Field label="Full name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Department"><Input value={f.dept} onChange={(e) => setF({ ...f, dept: e.target.value })} /></Field>
            <Field label="Year"><Select value={f.year} onChange={(e) => setF({ ...f, year: e.target.value })}>{["1st", "2nd", "3rd", "4th", "Masters"].map((y) => <option key={y}>{y}</option>)}</Select></Field>
          </div>
        </div>
      </Modal>
      <ConfirmDialog open={!!rm} onClose={() => setRm(null)} onConfirm={() => void actions.removeMember(rm!.id).then((r) => r.ok && toast("Member removed"))} title="Remove member?" body={`${rm?.name} will lose access to club activities.`} confirmLabel="Remove" danger />
    </RequireRole>
  );
}

export function CommitteePage() {
  const { s } = usePersona();
  const { club, inst } = useMyClub();
  const execs = s.members.filter((m) => m.role);
  if (!club) return <EmptyState icon={School} title="No club linked" body="Your account isn't linked to a campus club yet." />;
  return (
    <RequireRole roles={["club_admin", "faculty"]}>
      <PageHeader title="Executive committee" description="2026–27 term. Changes require faculty advisor approval." />
      <Card>
        <ul className="divide-y divide-ink-100">
          {execs.map((m) => <li key={m.id} className="flex items-center gap-3 px-5 py-4"><Avatar name={m.name} size={40} /><div className="flex-1"><p className="font-medium">{m.name}</p><p className="text-sm text-ink-500">{m.dept} · {m.year} year</p></div><Badge tone="green">{m.role}</Badge></li>)}
          <li className="flex items-center gap-3 px-5 py-4"><Avatar name={club.facultyAdvisor} size={40} /><div className="flex-1"><p className="font-medium">{club.facultyAdvisor}</p><p className="text-sm text-ink-500">{inst?.name}</p></div><Badge tone="navy">Faculty Advisor</Badge></li>
        </ul>
        <div className="border-t border-ink-100 p-5"><Button variant="outline" onClick={() => void actions.requestCommitteeChange().then((r) => r.ok && toast("Change request sent to faculty advisor"))}>Propose committee change</Button></div>
      </Card>
    </RequireRole>
  );
}

export function MarketPage() {
  const { s } = usePersona();
  const { club, nextMarket } = useMyClub();
  const canManage = s.activeRole === "club_admin" || s.activeRole === "faculty";
  const [apply, setApply] = useState(false);
  const [sale, setSale] = useState<{ id: string; v: string } | null>(null);
  const [f, setF] = useState({ venture: "", product: "" });
  const winner = [...s.market].filter((m) => m.sales).sort((a, b) => b.sales! - a.sales!)[0];
  return (
    <>
      <PageHeader eyebrow={club?.name ?? "Campus club"} title="Monthly Startup Market" description={nextMarket ? `${new Date(nextMarket.date).toLocaleString("en", { month: "long", timeZone: "UTC" })} market · ${formatDate(nextMarket.date)} · ${nextMarket.venue} · ${nextMarket.capacity} stalls` : "Current market"} actions={<Button onClick={() => setApply(true)}><Plus className="size-4" /> Apply for a stall</Button>} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Approved stalls" value={s.market.filter((m) => m.status === "Approved").length} icon={Store} />
        <Stat label="Pending applications" value={s.market.filter((m) => m.status === "Applied").length} icon={Inbox} />
        <Stat label="Best seller" value={<span className="text-lg">{winner?.venture ?? "—"}</span>} icon={Award} hint={winner ? formatBDT(winner.sales!) : ""} />
      </div>
      <Card className="mt-6">
        <CardHeader title="Participants" description={canManage ? "Approve applications, record sales and announce winners." : "Read-only — club executives manage approvals."} action={canManage ? <Button size="sm" variant="outline" onClick={() => void actions.announceWinner().then((r) => r.ok && toast("Winner announced", `${r.data.venture} — best seller. Members have been notified.`))}>Announce winner</Button> : undefined} />
        <Table head={["Venture", "Owner", "Product", "Status", "Sales", ""]}>
          {s.market.map((m) => (
            <tr key={m.id}>
              <Td className="font-medium">{m.venture}</Td><Td>{m.owner}</Td><Td className="text-ink-500">{m.product}</Td>
              <Td><Badge tone={m.status === "Approved" ? "green" : m.status === "Applied" ? "amber" : "red"}>{m.status}</Badge></Td>
              <Td className="tabular-nums">{m.sales ? formatBDT(m.sales) : "—"}</Td>
              <Td className="text-right">
                {canManage && m.status === "Applied" && <span className="flex justify-end gap-2"><Button size="sm" onClick={() => void actions.setMarket(m.id, { status: "Approved" }).then((r) => r.ok && toast(`${m.venture} approved`))}>Approve</Button><Button size="sm" variant="outline" onClick={() => void actions.setMarket(m.id, { status: "Rejected" }).then((r) => r.ok && toast("Application rejected"))}>Reject</Button></span>}
                {canManage && m.status === "Approved" && <Button size="sm" variant="ghost" onClick={() => setSale({ id: m.id, v: String(m.sales ?? "") })}>Record sales</Button>}
              </Td>
            </tr>
          ))}
        </Table>
      </Card>
      <Modal open={apply} onClose={() => setApply(false)} title="Apply for a stall" footer={<><Button variant="outline" onClick={() => setApply(false)}>Cancel</Button><Button disabled={!f.venture.trim() || !f.product.trim()} onClick={async () => { const r = await actions.applyMarket({ ...f, owner: currentPersonaName(s) }); if (!r.ok) return; setApply(false); setF({ venture: "", product: "" }); toast("Application submitted", "The club executive committee will review it."); }}>Submit</Button></>}>
        <div className="space-y-4"><Field label="Venture name"><Input value={f.venture} onChange={(e) => setF({ ...f, venture: e.target.value })} /></Field><Field label="What will you sell?"><Input value={f.product} onChange={(e) => setF({ ...f, product: e.target.value })} /></Field></div>
      </Modal>
      <Modal open={!!sale} onClose={() => setSale(null)} title="Record sales (BDT)" size="sm" footer={<><Button variant="outline" onClick={() => setSale(null)}>Cancel</Button><Button onClick={async () => { const n = Number(sale!.v); if (!(n >= 0)) return toast("Enter a valid amount", undefined, "error"); const r = await actions.setMarket(sale!.id, { sales: n }); if (!r.ok) return; setSale(null); toast("Sales recorded"); }}>Save</Button></>}>
        <Field label="Total sales"><Input type="number" min={0} value={sale?.v ?? ""} onChange={(e) => setSale({ ...sale!, v: e.target.value })} /></Field>
      </Modal>
    </>
  );
}
const currentPersonaName = (s: Parameters<typeof currentPersona>[0]) => currentPersona(s)?.name ?? "Member";

export function ReportsPage({ region }: { region?: boolean }) {
  const { s } = usePersona();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(`${new Date(todayISO()).toLocaleString("en", { month: "long", timeZone: "UTC" })} activity report`);
  const [highlights, setHighlights] = useState("");
  const reviewing = s.activeRole === "division_coord" || s.activeRole === "district_coord";
  return (
    <>
      <PageHeader title={region ? "Reports" : "Activity reports"} description={region ? "Monthly reports from campuses in your area." : "Monthly reports go to your district coordinator."} actions={!reviewing ? <Button onClick={() => setOpen(true)}><Plus className="size-4" /> New report</Button> : undefined} />
      <Card>
        <Table head={["Report", "Period", "Created", "Status", ""]}>
          {s.reports.map((r) => (
            <tr key={r.id}>
              <Td className="font-medium"><FileBarChart className="mr-2 inline size-4 text-ink-400" />{r.title}</Td><Td>{r.period}</Td><Td className="text-ink-500">{formatDate(r.created)}</Td>
              <Td><Badge tone={r.status === "Reviewed" ? "green" : r.status === "Submitted" ? "blue" : "neutral"}>{r.status}</Badge></Td>
              <Td className="text-right">{!reviewing && r.status === "Draft" && <Button size="sm" onClick={() => void actions.submitReport(r.id).then((x) => x.ok && toast("Report submitted to district coordinator"))}>Submit</Button>}{reviewing && r.status === "Submitted" && <Button size="sm" variant="outline" onClick={() => void actions.reviewReport(r.id).then((x) => x.ok && toast("Report marked reviewed"))}>Mark reviewed</Button>}</Td>
            </tr>
          ))}
        </Table>
      </Card>
      <Modal open={open} onClose={() => setOpen(false)} title="New activity report" footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={async () => { const r = await actions.addReport(title, monthLabel(), highlights || undefined); if (!r.ok) return; setOpen(false); setHighlights(""); toast("Draft created"); }}>Create draft</Button></>}>
        <div className="space-y-4"><Field label="Title"><Input value={title} onChange={(e) => setTitle(e.target.value)} /></Field><Field label="Highlights"><Textarea value={highlights} onChange={(e) => setHighlights(e.target.value)} placeholder="Events held, participation, market results, challenges…" /></Field></div>
      </Modal>
    </>
  );
}

// ═════════ COORDINATORS
export function RegionOverview() {
  const { s, p } = usePersona();
  const isDiv = s.activeRole === "division_coord";
  const divisionId = districtById(p!.districtId)!.divisionId;
  const area = isDiv ? divisions.find((d) => d.id === divisionId)!.name + " Division" : districtById(p!.districtId)!.name + " District";
  const dists = isDiv ? districts.filter((d) => d.divisionId === divisionId) : [districtById(p!.districtId)!];
  const inArea = (did: string) => dists.some((d) => d.id === did);
  const { institutions, founders, businesses: seedBiz, events } = useCatalog();
  const insts = institutions.filter((i) => inArea(i.districtId));
  const fs = founders.filter((f) => inArea(f.districtId));
  const bs = seedBiz.filter((b) => inArea(b.districtId));
  const evs = events.filter((e) => inArea(e.districtId));
  return (
    <>
      <PageHeader eyebrow={isDiv ? "Divisional coordinator" : "District coordinator"} title={area} description="Campus activity, founders and events in your area." actions={<Button href="/dashboard/region/reports" variant="outline">Review reports</Button>} />
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <Stat label="Institutions" value={insts.length} icon={School} hint={`${insts.filter((i) => i.clubStatus === "active").length} active clubs`} />
        <Stat label="Founders" value={fs.length} icon={Users} />
        <Stat label="Businesses" value={bs.length} icon={Building2} />
        <Stat label="Events" value={evs.length} icon={CalendarCheck} />
      </div>
      {isDiv && (
        <Card className="mt-6">
          <CardHeader title="Founder profiles by district" description="Public founder profiles" />
          <div className="p-5"><BarChart data={dists.map((d) => ({ label: d.name, value: fs.filter((f) => f.districtId === d.id).length }))} /></div>
        </Card>
      )}
      <Card className="mt-6">
        <CardHeader title="Campuses" action={<Link href="/dashboard/region/campuses" className="text-sm font-medium text-brand-700">Manage</Link>} />
        {insts.length ? <ul className="divide-y divide-ink-100">{insts.map((i) => <li key={i.id} className="flex items-center gap-3 px-5 py-3"><School className="size-4 text-ink-400" /><span className="flex-1 text-sm font-medium">{i.name}</span><Badge tone={i.clubStatus === "active" ? "green" : i.clubStatus === "pending" ? "amber" : "neutral"}>{i.clubStatus === "active" ? "Active" : i.clubStatus === "pending" ? "Pending" : "No club"}</Badge></li>)}</ul> : <p className="p-5 text-sm text-ink-500">No campuses registered yet — a growth opportunity.</p>}
      </Card>
    </>
  );
}

export function RegionCampusesPage() {
  const { s, p } = usePersona();
  const { institutions, clubs } = useCatalog();
  const isDiv = s.activeRole === "division_coord";
  const divisionId = districtById(p!.districtId)!.divisionId;
  const insts = institutions.filter((i) => (isDiv ? districtById(i.districtId)?.divisionId === divisionId : i.districtId === p!.districtId));
  return (
    <RequireRole roles={["district_coord", "division_coord"]}>
      <PageHeader title={isDiv ? "Districts & campuses" : "Assigned campuses"} description="Coordinate campus representatives and track club health." />
      <Card>
        <Table head={["Institution", "Type", "District", "Club", "Representative", ""]}>
          {insts.map((i) => {
            const c = clubs.find((x) => x.institutionId === i.id);
            return (
              <tr key={i.id}>
                <Td className="font-medium">{i.name}</Td><Td>{i.type}</Td><Td>{districtById(i.districtId)?.name}</Td>
                <Td>{c ? <Badge tone="green">{c.members} members</Badge> : <Badge>{i.clubStatus === "pending" ? "Pending" : "None"}</Badge>}</Td>
                <Td className="text-ink-500">{c?.president ?? "—"}</Td>
                <Td className="text-right"><Button size="sm" variant="ghost" href={`/campus/${i.slug}`}>View</Button></Td>
              </tr>
            );
          })}
        </Table>
        {!insts.length && <div className="p-5"><EmptyState icon={School} title="No institutions in your area yet" body="Invite schools and colleges to apply." action={<Button href="/campus/apply" variant="outline">Share application link</Button>} /></div>}
      </Card>
    </RequireRole>
  );
}

