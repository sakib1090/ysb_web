"use client";
import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Building2, Plus, Pencil, Users, Eye, CalendarDays, ArrowRight, Network, UserPlus, Check, X, Trash2, QrCode, Trophy, Sparkles, Bookmark, Bell, BellOff, CheckCheck,
  ExternalLink, HeartHandshake, Inbox, Search, Shield, Download, Globe, UserMinus,
} from "lucide-react";
import QRCode from "qrcode";
import {
  categories, divisions, districtsOf, districtById, stageLabels, formatDate, daysUntil, placeLabel, roleLabels,
  type Business, type Founder, type Stage,
} from "@ysb/shared";
import { actions, allBusinesses, currentPersona, demoMode, findPerson, isOffline, toast, useCatalog, useDemo, type DemoState } from "@/lib/store";
import { download } from "@/lib/api";
import { cn } from "@/lib/cn";
import { Alert, Avatar, Badge, Button, Card, CardHeader, Checkbox, ConfirmDialog, EmptyState, Field, Input, Logo, Modal, Progress, Segmented, Select, Stat, Switch, Table, Tabs, Td, Textarea } from "../ui/primitives";
import { LineChart } from "../ui/charts";
import { EventCard, MentorCard, OpportunityCard, StageBadge, VerificationBadge } from "../ui/domain";
import { PageHeader, RequireRole } from "./shell";
import { DeleteAccount } from "./account";
import { SecurityCard } from "./mfa";

// ───────── helpers
export function useMe() {
  return useDemo((s) => {
    const p = currentPersona(s);
    const base = p?.founderId ? findPerson(s, p.founderId) : undefined;
    const founder: Founder | undefined = base ? { ...base, ...s.profileEdits[base.id] } : undefined;
    const myBiz = p?.founderId ? allBusinesses(s).filter((b) => b.founderIds.includes(p.founderId!)) : [];
    return { s, p, founder, myBiz };
  });
}

function completion(f?: Founder, biz: Business[] = []) {
  if (!f) return 40;
  const checks = [f.bio.length > 40, f.headline, f.skills.length >= 3, f.education, f.languages.length, biz.length > 0, f.verification === "verified", f.interests.length >= 2];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

// ───────── Overview
const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };
export function FounderOverview() {
  const { s, p, founder, myBiz } = useMe();
  const { events, mentors, opportunities } = useCatalog();
  const myEvents = events.filter((e) => s.eventRegs[e.slug]?.status === "Registered" && daysUntil(e.date) >= 0);
  const pct = completion(founder, myBiz);
  const conns = Object.values(s.connections).filter((c) => c === "accepted").length;
  const views = s.profileViews;
  const thisMonth = views[views.length - 1]?.value ?? 0;
  const lastMonth = views[views.length - 2]?.value ?? 0;
  const delta = lastMonth ? `${thisMonth >= lastMonth ? "+" : ""}${Math.round(((thisMonth - lastMonth) / lastMonth) * 100)}%` : undefined;
  return (
    <>
      <PageHeader eyebrow="Founder workspace" title={`${greeting()}, ${p?.name.split(" ")[0]}`} description="Here's what's happening across your ventures and network." actions={<Button href="/dashboard/businesses/new"><Plus className="size-4" /> Add business</Button>} />
      {pct < 100 && (
        <Card className="mb-6 flex flex-col gap-4 p-5 md:flex-row md:items-center">
          <div className="flex-1">
            <p className="text-sm font-medium">Your profile is {pct}% complete</p>
            <p className="text-sm text-ink-500">Complete profiles appear higher in the directory and are eligible for awards.</p>
            <Progress value={pct} className="mt-3 max-w-md" />
          </div>
          <Button href="/dashboard/profile" variant="outline">Complete profile</Button>
        </Card>
      )}
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <Stat label="Businesses" value={myBiz.length} icon={Building2} hint={`${myBiz.filter((b) => b.verification === "verified").length} verified`} />
        <Stat label="Connections" value={conns} icon={Network} hint={`${s.incoming.filter((i) => i.status === "pending").length} pending requests`} />
        <Stat label="Profile views" value={thisMonth} icon={Eye} delta={delta} hint="this month" />
        <Stat label="Upcoming events" value={myEvents.length} icon={CalendarDays} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader title="Business portfolio" action={<Link href="/dashboard/businesses" className="text-sm font-medium text-brand-700">Manage</Link>} />
          {myBiz.length ? (
            <ul className="divide-y divide-ink-100">
              {myBiz.map((b) => (
                <li key={b.id} className="flex items-center gap-4 px-5 py-4">
                  <Logo name={b.name} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{b.name}</p>
                    <p className="truncate text-sm text-ink-500">{b.category} · {stageLabels[b.stage]}</p>
                  </div>
                  <VerificationBadge status={b.verification} />
                  <Button href={`/dashboard/businesses/edit?id=${b.id}`} variant="ghost" size="icon" aria-label={`Edit ${b.name}`}><Pencil className="size-4" /></Button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-5"><EmptyState icon={Building2} title="No businesses yet" body="Add your first venture to appear in the startup directory." action={<Button href="/dashboard/businesses/new">Add business</Button>} /></div>
          )}
        </Card>
        <Card>
          <CardHeader title="Notifications" action={<Link href="/dashboard/notifications" className="text-sm font-medium text-brand-700">View all</Link>} />
          <ul className="divide-y divide-ink-100">
            {s.notifications.slice(0, 4).map((n) => (
              <li key={n.id} className="flex gap-3 px-5 py-3">
                <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-signal")} />
                <div><p className="text-sm font-medium leading-snug">{n.title}</p><p className="text-xs text-ink-500">{n.body}</p></div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader title="Profile views" description="Last 6 months" />
          <div className="p-5"><LineChart data={views} /></div>
        </Card>
        <Card>
          <CardHeader title="Your upcoming events" action={<Link href="/events" className="text-sm font-medium text-brand-700">Browse</Link>} />
          {myEvents.length ? (
            <ul className="divide-y divide-ink-100">
              {myEvents.map((e) => (
                <li key={e.id}><Link href={`/events/${e.slug}`} className="block px-5 py-3 hover:bg-ink-50"><p className="text-sm font-medium">{e.title}</p><p className="text-xs text-ink-500">{formatDate(e.date)} · {e.time}</p></Link></li>
              ))}
            </ul>
          ) : <p className="p-5 text-sm text-ink-500">No upcoming registrations.</p>}
        </Card>
      </div>
      <h2 className="mt-10 mb-4 text-lg font-semibold tracking-tight">Suggested mentors</h2>
      <div className="grid gap-5 md:grid-cols-3">{mentors.filter((m) => m.availability !== "paused").slice(0, 3).map((m) => <MentorCard key={m.id} m={m} />)}</div>
      <h2 className="mt-10 mb-4 text-lg font-semibold tracking-tight">Recommended opportunities</h2>
      <div className="grid gap-5 md:grid-cols-3">{opportunities.filter((o) => o.status !== "Closed").slice(1, 4).map((o) => <OpportunityCard key={o.id} o={o} />)}</div>
    </>
  );
}

// ───────── Profile
export function ProfileEditor() {
  const { s, p, founder } = useMe();
  const key = founder?.id ?? p?.id ?? "";
  const base = founder ?? ({ name: p?.name ?? "", headline: p?.headline ?? "", bio: "", districtId: p?.districtId ?? "dhaka", institution: p?.institution ?? "", education: "", skills: [], interests: [], languages: ["Bangla", "English"] } as unknown as Founder);
  const merged = { ...base, ...s.profileEdits[key] };
  const [f, setF] = useState({ headline: merged.headline, bio: merged.bio, division: districtById(merged.districtId)?.divisionId ?? "dhaka", districtId: merged.districtId, institution: merged.institution, education: merged.education, skills: merged.skills.join(", "), interests: merged.interests.join(", "), languages: merged.languages.join(", ") });
  const [e, setE] = useState<Record<string, string>>({});
  const save = () => {
    const errs = { headline: f.headline.trim().length < 5 ? "Add a headline (5+ characters)" : "", bio: f.bio.trim().length < 20 ? "Bio should be at least 20 characters" : "", districtId: f.districtId ? "" : "Select a district" };
    setE(errs);
    if (Object.values(errs).some(Boolean)) return toast("Please fix the highlighted fields", undefined, "error");
    const split = (v: string) => v.split(",").map((x) => x.trim()).filter(Boolean);
    void actions.editProfile(key, { headline: f.headline, bio: f.bio, districtId: f.districtId, institution: f.institution, education: f.education, skills: split(f.skills), interests: split(f.interests), languages: split(f.languages) }).then((r) => r.ok && toast("Profile saved", "Changes are visible on your public profile."));
  };
  return (
    <>
      <PageHeader title="My profile" description="This is what other members see. Contact details are never public." actions={founder ? <Button href={`/founders/${founder.slug}`} variant="outline"><ExternalLink className="size-4" /> View public profile</Button> : undefined} />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card>
          <CardHeader title="Basic information" />
          <div className="space-y-5 p-5">
            <div className="flex items-center gap-4">
              <Avatar name={p?.name ?? ""} size={64} />
              <div><p className="font-medium">{p?.name}</p><p className="text-sm text-ink-500">{p?.email} · private</p></div>
              <Button variant="outline" size="sm" className="ml-auto" onClick={() => toast("Photo upload not connected", "File storage (S3/R2) is an integration point.", "info")}>Change photo</Button>
            </div>
            <Field label="Headline" required error={e.headline}><Input value={f.headline} onChange={(x) => setF({ ...f, headline: x.target.value })} aria-invalid={!!e.headline} /></Field>
            <Field label="Bio" required error={e.bio} hint={`${f.bio.length}/600`}><Textarea rows={4} maxLength={600} value={f.bio} onChange={(x) => setF({ ...f, bio: x.target.value })} aria-invalid={!!e.bio} /></Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Division"><Select value={f.division} onChange={(x) => setF({ ...f, division: x.target.value, districtId: "" })}>{divisions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></Field>
              <Field label="District" required error={e.districtId}><Select value={f.districtId} onChange={(x) => setF({ ...f, districtId: x.target.value })}><option value="">Select…</option>{districtsOf(f.division).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></Field>
              <Field label="Institution"><Input value={f.institution} onChange={(x) => setF({ ...f, institution: x.target.value })} /></Field>
              <Field label="Education"><Input value={f.education} onChange={(x) => setF({ ...f, education: x.target.value })} /></Field>
            </div>
            <Field label="Skills" hint="Comma separated"><Input value={f.skills} onChange={(x) => setF({ ...f, skills: x.target.value })} /></Field>
            <Field label="Entrepreneurial interests" hint="Comma separated"><Input value={f.interests} onChange={(x) => setF({ ...f, interests: x.target.value })} /></Field>
            <Field label="Languages" hint="Comma separated"><Input value={f.languages} onChange={(x) => setF({ ...f, languages: x.target.value })} /></Field>
          </div>
          <div className="flex justify-end gap-2 border-t border-ink-100 px-5 py-3"><Button onClick={save}>Save changes</Button></div>
        </Card>
        <div className="space-y-6">
          <PrivacyCard />
          {founder && (
            <Card className="p-5">
              <p className="text-sm font-medium">Verification</p>
              <div className="mt-2"><VerificationBadge status={founder.verification} /></div>
              <p className="mt-2 text-sm text-ink-500">Verified by an authorised admin after reviewing ID documents.</p>
              <Link href="/trust" className="mt-3 inline-block text-sm text-brand-700 hover:underline">What verification means</Link>
            </Card>
          )}
          <Card className="p-5">
            <p className="text-sm font-medium">Roles on this account</p>
            <div className="mt-3 flex flex-wrap gap-1.5">{p?.roles.map((r) => <Badge key={r} tone="green">{roleLabels[r]}</Badge>)}</div>
          </Card>
        </div>
      </div>
    </>
  );
}

function PrivacyCard() {
  const pv = useDemo((s) => s.privacy);
  return (
    <Card>
      <CardHeader title="Privacy" description="Private by default for members under 18" />
      <div className="divide-y divide-ink-100 px-5">
        <div className="py-3">
          <p className="mb-2 text-sm font-medium">Profile visibility</p>
          <Segmented value={pv.profile} onChange={(v) => { actions.setPrivacy({ profile: v }); toast("Privacy updated"); }} options={[{ value: "public", label: "Public" }, { value: "members", label: "Members" }, { value: "private", label: "Private" }]} />
        </div>
        <Switch checked={pv.contact} onChange={(v) => actions.setPrivacy({ contact: v })} label="Show contact details to connections" />
        <Switch checked={pv.education} onChange={(v) => actions.setPrivacy({ education: v })} label="Show education" />
        <Switch checked={pv.businesses} onChange={(v) => actions.setPrivacy({ businesses: v })} label="Show businesses" />
        <div className="py-3">
          <p className="mb-2 text-sm font-medium">Who can send connection requests</p>
          <Select value={pv.connections} onChange={(e) => actions.setPrivacy({ connections: e.target.value as DemoState["privacy"]["connections"] })}>
            <option value="everyone">Any member</option>
            <option value="verified">Verified members only</option>
            <option value="none">No one</option>
          </Select>
        </div>
      </div>
    </Card>
  );
}

// ───────── Businesses
export function BusinessesPage() {
  const { myBiz } = useMe();
  return (
    <RequireRole roles={["founder", "cofounder"]}>
      <PageHeader title="My businesses" description="One founder account can manage several ventures. Each needs separate verification." actions={<Button href="/dashboard/businesses/new"><Plus className="size-4" /> Add business</Button>} />
      {myBiz.length ? (
        <div className="grid gap-5 md:grid-cols-2">
          {myBiz.map((b) => (
            <Card key={b.id} className="p-5">
              <div className="flex items-start gap-4">
                <Logo name={b.name} size={48} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-semibold">{b.name}</p>
                  <p className="text-sm text-ink-500">{b.tagline}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5"><Badge tone="green">{b.category}</Badge><StageBadge stage={b.stage} /><VerificationBadge status={b.verification} /></div>
                </div>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-3 border-t border-ink-100 pt-4 text-sm">
                <div><p className="text-ink-500">Founders</p><p className="font-medium">{b.founderIds.length}</p></div>
                <div><p className="text-ink-500">Team</p><p className="font-medium">{b.team.length}</p></div>
                <div><p className="text-ink-500">Location</p><p className="truncate font-medium">{districtById(b.districtId)?.name}</p></div>
              </div>
              <div className="mt-4 flex gap-2">
                <Button href={`/dashboard/businesses/edit?id=${b.id}`} variant="outline" size="sm"><Pencil className="size-4" /> Edit</Button>
                <Button href={`/startups/${b.slug}`} variant="ghost" size="sm"><ExternalLink className="size-4" /> Public page</Button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState icon={Building2} title="No businesses yet" body="Add your first venture to appear in the national startup directory." action={<Button href="/dashboard/businesses/new">Add business</Button>} />
      )}
    </RequireRole>
  );
}

const models: Business["model"][] = ["B2B", "B2C", "B2B2C", "Marketplace", "Social enterprise", "D2C"];
function BusinessForm({ existing }: { existing?: Business }) {
  const router = useRouter();
  const { p } = useMe();
  const [f, setF] = useState({
    name: existing?.name ?? "", tagline: existing?.tagline ?? "", description: existing?.description ?? "", category: existing?.category ?? "", stage: (existing?.stage ?? "idea") as Stage, model: existing?.model ?? ("B2C" as Business["model"]),
    division: existing ? districtById(existing.districtId)?.divisionId ?? "" : "", districtId: existing?.districtId ?? "", founded: String(existing?.founded ?? 2026), website: existing?.website ?? "", products: existing?.products.join(", ") ?? "", targetMarket: existing?.targetMarket ?? "",
  });
  const [e, setE] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v, ...(k === "division" ? { districtId: "" } : {}) }));
  const submit = async () => {
    const y = Number(f.founded);
    const errs = {
      name: f.name.trim().length < 2 ? "Business name is required" : "",
      tagline: f.tagline.trim().length < 5 ? "Add a one-line description" : "",
      description: f.description.trim().length < 30 ? "Describe the business (30+ characters)" : "",
      category: f.category ? "" : "Choose a category",
      districtId: f.districtId ? "" : "Choose a district",
      founded: y >= 1990 && y <= new Date().getFullYear() ? "" : `Enter a year between 1990 and ${new Date().getFullYear()}`,
      website: !f.website || /^[\w.-]+\.[a-z]{2,}/i.test(f.website.replace(/^https?:\/\//, "")) ? "" : "Enter a valid domain",
    };
    setE(errs);
    if (Object.values(errs).some(Boolean)) return toast("Please fix the highlighted fields", undefined, "error");
    const products = f.products.split(",").map((x) => x.trim()).filter(Boolean);
    if (busy) return;
    setBusy(true);
    const r = existing
      ? await actions.editBusiness(existing.id, { name: f.name, tagline: f.tagline, description: f.description, category: f.category, industry: f.category, stage: f.stage, model: f.model, districtId: f.districtId, founded: y, website: f.website, products, targetMarket: f.targetMarket })
      : await actions.createBusiness({ name: f.name, tagline: f.tagline, description: f.description, category: f.category, stage: f.stage, model: f.model, districtId: f.districtId, founded: y, website: f.website, products, targetMarket: f.targetMarket }, p?.founderId);
    setBusy(false);
    if (!r.ok) return setE((x) => ({ ...x, ...(r.fields ?? {}) }));
    toast(existing ? "Business updated" : "Business created", existing ? undefined : "Submitted for verification. It's listed as Pending until approved.");
    router.push("/dashboard/businesses");
  };
  return (
    <Card>
      <div className="grid gap-5 p-6 md:grid-cols-2">
        <Field label="Business name" required error={e.name}><Input value={f.name} onChange={(x) => set("name", x.target.value)} aria-invalid={!!e.name} /></Field>
        <Field label="One-line description" required error={e.tagline}><Input value={f.tagline} onChange={(x) => set("tagline", x.target.value)} aria-invalid={!!e.tagline} placeholder="e.g. Fair prices from farm to retail" /></Field>
        <div className="md:col-span-2"><Field label="Detailed description" required error={e.description}><Textarea rows={4} value={f.description} onChange={(x) => set("description", x.target.value)} aria-invalid={!!e.description} /></Field></div>
        <Field label="Category" required error={e.category}><Select value={f.category} onChange={(x) => set("category", x.target.value)} aria-invalid={!!e.category}><option value="">Select…</option>{categories.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Business model"><Select value={f.model} onChange={(x) => set("model", x.target.value)}>{models.map((m) => <option key={m}>{m}</option>)}</Select></Field>
        <Field label="Startup stage"><Select value={f.stage} onChange={(x) => set("stage", x.target.value)}>{Object.entries(stageLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="Founding year" required error={e.founded}><Input type="number" value={f.founded} onChange={(x) => set("founded", x.target.value)} aria-invalid={!!e.founded} /></Field>
        <Field label="Headquarters division"><Select value={f.division} onChange={(x) => set("division", x.target.value)}><option value="">Select…</option>{divisions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></Field>
        <Field label="District" required error={e.districtId}><Select value={f.districtId} disabled={!f.division} onChange={(x) => set("districtId", x.target.value)} aria-invalid={!!e.districtId}><option value="">Select…</option>{f.division && districtsOf(f.division).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></Field>
        <Field label="Website" error={e.website}><Input value={f.website} onChange={(x) => set("website", x.target.value)} placeholder="yourbusiness.com" aria-invalid={!!e.website} /></Field>
        <Field label="Products & services" hint="Comma separated"><Input value={f.products} onChange={(x) => set("products", x.target.value)} /></Field>
        <div className="md:col-span-2"><Field label="Target market"><Input value={f.targetMarket} onChange={(x) => set("targetMarket", x.target.value)} /></Field></div>
      </div>
      {!existing && <div className="px-6 pb-2"><Alert tone="info">New businesses start as <strong>Pending verification</strong>. The verified badge appears only after an admin approves your documents.</Alert></div>}
      <div className="flex justify-end gap-2 border-t border-ink-100 px-6 py-4">
        <Button variant="outline" href="/dashboard/businesses">Cancel</Button>
        <Button onClick={submit}>{existing ? "Save changes" : "Create business"}</Button>
      </div>
    </Card>
  );
}

export function NewBusinessPage() {
  return (
    <RequireRole roles={["founder", "cofounder"]}>
      <PageHeader title="Add a business" description="Register a venture you own or co-founded." />
      <BusinessForm />
    </RequireRole>
  );
}

function EditInner() {
  const id = useSearchParams().get("id");
  const { myBiz } = useMe();
  const b = myBiz.find((x) => x.id === id);
  if (!b) return <EmptyState icon={Building2} title="Business not found" body="You can only edit businesses you founded." action={<Button href="/dashboard/businesses">Back</Button>} />;
  return (
    <>
      <PageHeader title={`Edit ${b.name}`} description="Changes appear on the public business page immediately." />
      <BusinessForm existing={b} />
      <div className="mt-6"><TeamEditor b={b} /></div>
    </>
  );
}
export function EditBusinessPage() {
  return (
    <RequireRole roles={["founder", "cofounder"]}>
      <Suspense><EditInner /></Suspense>
    </RequireRole>
  );
}

function TeamEditor({ b }: { b: Business }) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [del, setDel] = useState<string | null>(null);
  const s = useDemo((x) => x);
  const fs = b.founderIds.map((id) => findPerson(s, id)).filter(Boolean) as Founder[];
  return (
    <Card>
      <CardHeader title={`${b.name} — founders & team`} description="Co-founders link their own profiles; team members are listed by name and role." />
      <ul className="divide-y divide-ink-100">
        {fs.map((f) => (
          <li key={f.id} className="flex items-center gap-3 px-5 py-3"><Avatar name={f.name} size={34} /><div className="flex-1"><p className="text-sm font-medium">{f.name}</p><p className="text-xs text-ink-500">Founder · linked profile</p></div><Badge tone="green">Founder</Badge></li>
        ))}
        {b.team.map((t) => (
          <li key={t.name} className="flex items-center gap-3 px-5 py-3"><Avatar name={t.name} size={34} /><div className="flex-1"><p className="text-sm font-medium">{t.name}</p><p className="text-xs text-ink-500">{t.role}</p></div><Button variant="ghost" size="icon" onClick={() => setDel(t.name)} aria-label={`Remove ${t.name}`}><Trash2 className="size-4" /></Button></li>
        ))}
      </ul>
      <form
        className="flex flex-col gap-2 border-t border-ink-100 p-5 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim().length < 2 || role.trim().length < 2) return toast("Enter a name and role", undefined, "error");
          void actions.addTeamMember(b.id, { name: name.trim(), role: role.trim() }).then((r) => {
            if (!r.ok) return;
            setName("");
            setRole("");
            toast("Team member added");
          });
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" aria-label="Team member name" />
        <Input value={role} onChange={(e) => setRole(e.target.value)} placeholder="Role, e.g. Operations lead" aria-label="Role" />
        <Button type="submit" variant="outline" className="shrink-0"><UserPlus className="size-4" /> Add</Button>
      </form>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={() => { void actions.removeTeamMember(b.id, del!).then((r) => r.ok && toast("Team member removed")); }} title="Remove team member?" body={`${del} will be removed from ${b.name}.`} confirmLabel="Remove" danger />
    </Card>
  );
}

export function TeamPage() {
  const { myBiz } = useMe();
  return (
    <RequireRole roles={["founder", "cofounder"]}>
      <PageHeader title="Team members" description="Manage founders and team across all your businesses." />
      <div className="space-y-6">{myBiz.length ? myBiz.map((b) => <TeamEditor key={b.id} b={b} />) : <EmptyState icon={Users} title="No businesses" body="Add a business to manage its team." action={<Button href="/dashboard/businesses/new">Add business</Button>} />}</div>
    </RequireRole>
  );
}

// ───────── Network
export function NetworkPage() {
  const { s, p } = useMe();
  const [tab, setTab] = useState<"connections" | "requests" | "sent" | "following" | "discover">("connections");
  const [q, setQ] = useState("");
  const [remove, setRemove] = useState<Founder | null>(null);
  const catalogFounders = useCatalog().founders;
  const founders = [...catalogFounders, ...s.people.filter((x) => !catalogFounders.some((c) => c.id === x.id))];
  const others = founders.filter((f) => f.id !== p?.founderId && f.id !== p?.id);
  const accepted = others.filter((f) => s.connections[f.id] === "accepted");
  const sent = others.filter((f) => s.connections[f.id] === "pending");
  const following = others.filter((f) => s.follows.includes(f.id));
  const incoming = s.incoming.filter((i) => i.status === "pending");
  const me = p?.founderId ? findPerson(s, p.founderId) : undefined;
  const suggested = others
    .filter((f) => catalogFounders.some((c) => c.id === f.id))
    .filter((f) => !s.connections[f.id] || s.connections[f.id] === "cancelled")
    .map((f) => ({ f, score: (me ? f.interests.filter((i) => me.interests.includes(i)).length * 2 + (f.districtId === me.districtId ? 1 : 0) : 0) + (f.openToCofounder ? 1 : 0) }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.f)
    .filter((f) => !q || f.name.toLowerCase().includes(q.toLowerCase()) || f.skills.join(" ").toLowerCase().includes(q.toLowerCase()));
  const Row = ({ f, children, note }: { f: Founder; children: React.ReactNode; note?: string }) => (
    <li className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
      <Link href={f.slug ? `/founders/${f.slug}` : "#"} className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar name={f.name} size={42} />
        <div className="min-w-0"><p className="flex items-center gap-1.5 font-medium">{f.name} <VerificationBadge status={f.verification} compact /></p><p className="truncate text-sm text-ink-500">{note ?? f.headline}</p></div>
      </Link>
      <div className="flex gap-2">{children}</div>
    </li>
  );
  return (
    <>
      <PageHeader title="My network" description="Connections, requests and co-founder discovery. Messaging opens only after a connection is accepted." />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "connections", label: "Connections", count: accepted.length }, { value: "requests", label: "Requests", count: incoming.length }, { value: "sent", label: "Sent", count: sent.length }, { value: "following", label: "Following", count: following.length }, { value: "discover", label: "Discover" }]} />
      <Card className="mt-6">
        {tab === "connections" && (accepted.length ? <ul className="divide-y divide-ink-100">{accepted.map((f) => <Row key={f.id} f={f}>{f.slug && <Button variant="outline" size="sm" href={`/founders/${f.slug}`}>View</Button>}<Button variant="ghost" size="sm" onClick={() => setRemove(f)}><UserMinus className="size-4" /> Remove</Button></Row>)}</ul> : <div className="p-5"><EmptyState icon={Network} title="No connections yet" body="Discover founders with shared interests." action={<Button onClick={() => setTab("discover")}>Discover founders</Button>} /></div>)}
        {tab === "requests" && (incoming.length ? <ul className="divide-y divide-ink-100">{incoming.map((r) => { const f = findPerson(s, r.founderId); if (!f) return null; return <Row key={r.founderId} f={f} note={`“${r.note}”`}><Button size="sm" onClick={() => { actions.respondIncoming(f.id, true); toast(`Connected with ${f.name}`); }}><Check className="size-4" /> Accept</Button><Button variant="outline" size="sm" onClick={() => { actions.respondIncoming(f.id, false); toast("Request declined", "They won't be notified."); }}><X className="size-4" /> Decline</Button></Row>; })}</ul> : <div className="p-5"><EmptyState icon={Inbox} title="No pending requests" body="You're all caught up." /></div>)}
        {tab === "sent" && (sent.length ? <ul className="divide-y divide-ink-100">{sent.map((f) => <Row key={f.id} f={f}><Badge tone="amber">Pending</Badge><Button variant="ghost" size="sm" onClick={() => { actions.cancelConnect(f.id); toast("Request cancelled"); }}>Cancel</Button></Row>)}</ul> : <div className="p-5"><EmptyState icon={UserPlus} title="No sent requests" body="Requests you send appear here until accepted." /></div>)}
        {tab === "following" && (following.length ? <ul className="divide-y divide-ink-100">{following.map((f) => <Row key={f.id} f={f}><Button variant="outline" size="sm" onClick={() => { actions.toggleFollow(f.id); toast(`Unfollowed ${f.name}`); }}><BellOff className="size-4" /> Unfollow</Button></Row>)}</ul> : <div className="p-5"><EmptyState icon={Bell} title="Not following anyone" body="Follow founders to get their updates." /></div>)}
        {tab === "discover" && (
          <>
            <div className="border-b border-ink-100 p-4"><div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or skill" className="pl-9" /></div></div>
            <ul className="divide-y divide-ink-100">
              {suggested.slice(0, 10).map((f) => (
                <Row key={f.id} f={f} note={`${f.headline}${f.openToCofounder ? " · open to co-founders" : ""}`}>
                  {s.connections[f.id] === "pending" ? <Badge tone="amber">Pending</Badge> : <Button size="sm" onClick={() => { actions.connect(f.id); toast(`Request sent to ${f.name}`); }}><UserPlus className="size-4" /> Connect</Button>}
                </Row>
              ))}
            </ul>
          </>
        )}
      </Card>
      <ConfirmDialog open={!!remove} onClose={() => setRemove(null)} onConfirm={() => { actions.removeConnection(remove!.id); toast("Connection removed"); }} title="Remove connection?" body={`You and ${remove?.name} will no longer be connected. They won't be notified.`} confirmLabel="Remove" danger />
    </>
  );
}

// ───────── Mentorship (mentee view)
export function MenteeMentorship() {
  const { s, p } = useMe();
  const { mentors } = useCatalog();
  const myKey = p?.founderId ?? p?.id;
  const mine = s.mentorship.filter((m) => m.fromId === myKey);
  const [withdraw, setWithdraw] = useState<string | null>(null);
  const tone = (st: string) => (st === "Scheduled" || st === "Accepted" ? "green" : st === "Pending" ? "amber" : st === "Declined" ? "red" : "neutral") as "green";
  return (
    <>
      <PageHeader title="Mentorship" description="Your requests and sessions. Mentors accept based on their availability." actions={<Button href="/mentors"><HeartHandshake className="size-4" /> Find a mentor</Button>} />
      {mine.length ? (
        <Card>
          <Table head={["Mentor", "Topic", "Requested", "Status", ""]}>
            {mine.map((r) => {
              const m = mentors.find((x) => x.id === r.mentorId);
              if (!m) return null;
              return (
                <tr key={r.id}>
                  <Td><Link href={`/mentors/${m.slug}`} className="flex items-center gap-3"><Avatar name={m.name} size={32} /><span className="font-medium">{m.name}</span></Link></Td>
                  <Td>{r.topic}</Td>
                  <Td className="text-ink-500">{formatDate(r.created)}</Td>
                  <Td><Badge tone={tone(r.status)}>{r.status}</Badge>{r.slot && <p className="mt-1 text-xs text-ink-500">{r.slot}</p>}</Td>
                  <Td className="text-right">{r.status === "Pending" && <Button variant="ghost" size="sm" onClick={() => setWithdraw(r.id)}>Withdraw</Button>}{r.status === "Completed" && !r.feedbackGiven && <Button variant="outline" size="sm" onClick={() => void actions.mentorshipFeedback(r.id, undefined).then((x) => x.ok && toast("Thanks for the feedback", "Feedback helps mentors improve."))}>Give feedback</Button>}</Td>
                </tr>
              );
            })}
          </Table>
        </Card>
      ) : (
        <EmptyState icon={HeartHandshake} title="No mentorship requests" body="Browse mentors by expertise and send a focused request." action={<Button href="/mentors">Browse mentors</Button>} />
      )}
      <ConfirmDialog open={!!withdraw} onClose={() => setWithdraw(null)} onConfirm={() => { actions.setMentorship(withdraw!, "Withdrawn"); toast("Request withdrawn"); }} title="Withdraw request?" body="The mentor will no longer see this request." confirmLabel="Withdraw" danger />
    </>
  );
}

// ───────── Events
/** Real QR code of the ticket code, drawn with the same crisp SVG style. Scanned at the door for check-in. */
function TicketQR({ code }: { code: string }) {
  const qr = QRCode.create(code, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  return (
    <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} className="size-44" shapeRendering="crispEdges" aria-label={`Ticket QR code ${code}`}>
      <rect x={-2} y={-2} width={n + 4} height={n + 4} fill="#fff" />
      {Array.from({ length: n * n }, (_, i) => (qr.modules.data[i] ? <rect key={i} x={i % n} y={Math.floor(i / n)} width="1" height="1" fill="#101828" /> : null))}
    </svg>
  );
}

export function MyEventsPage() {
  const { s, p } = useMe();
  const { events } = useCatalog();
  const [ticket, setTicket] = useState<string | null>(null);
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const regs = events.filter((e) => s.eventRegs[e.slug] && s.eventRegs[e.slug].status !== "Cancelled");
  const list = regs.filter((e) => (tab === "upcoming" ? daysUntil(e.date) >= 0 : daysUntil(e.date) < 0));
  const t = events.find((e) => e.slug === ticket);
  return (
    <>
      <PageHeader title="Events" description="Your registrations, tickets and participation certificates." actions={<Button href="/events" variant="outline">Browse events</Button>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "upcoming", label: "Upcoming", count: regs.filter((e) => daysUntil(e.date) >= 0).length }, { value: "past", label: "Past", count: regs.filter((e) => daysUntil(e.date) < 0).length }]} />
      <div className="mt-6">
        {list.length ? (
          <Card className="divide-y divide-ink-100">
            {list.map((e) => {
              const r = s.eventRegs[e.slug];
              return (
                <div key={e.id} className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center">
                  <div className="w-16 text-center"><p className="text-xs font-semibold text-signal">{formatDate(e.date).split(" ")[1].toUpperCase()}</p><p className="text-2xl font-semibold tabular-nums">{formatDate(e.date).split(" ")[0]}</p></div>
                  <div className="min-w-0 flex-1"><Link href={`/events/${e.slug}`} className="font-medium hover:text-brand-800">{e.title}</Link><p className="text-sm text-ink-500">{e.time} · {e.mode === "Online" ? "Online" : placeLabel(e.districtId)}</p></div>
                  <Badge tone={r.status === "Registered" ? "green" : "amber"}>{r.status}</Badge>
                  {tab === "upcoming" ? (
                    <div className="flex gap-2"><Button variant="outline" size="sm" onClick={() => setTicket(e.slug)}><QrCode className="size-4" /> Ticket</Button><Button variant="ghost" size="sm" onClick={() => void actions.cancelEvent(e.slug).then((r) => r.ok && toast("Registration cancelled"))}>Cancel</Button></div>
                  ) : r.attended ? (
                    <Button variant="outline" size="sm" href={`/dashboard/certificates?event=${e.slug}`}><Download className="size-4" /> Certificate</Button>
                  ) : <Badge>Not attended</Badge>}
                </div>
              );
            })}
          </Card>
        ) : (
          <EmptyState icon={CalendarDays} title={tab === "upcoming" ? "No upcoming registrations" : "No past events"} body="Browse meetups, workshops and pitch competitions near you." action={<Button href="/events">Browse events</Button>} />
        )}
      </div>
      <Modal open={!!t} onClose={() => setTicket(null)} title="Event ticket" size="sm">
        {t && (
          <div className="text-center">
            <div className="mx-auto inline-block rounded-xl border border-ink-200 p-3">{s.eventRegs[t.slug]?.ticketCode ? <TicketQR code={s.eventRegs[t.slug].ticketCode!} /> : null}</div>
            <p className="mt-4 font-semibold">{t.title}</p>
            <p className="text-sm text-ink-500">{formatDate(t.date)} · {t.time}</p>
            <p className="mt-1 text-sm">{p?.name}</p>
            <Alert tone={isOffline ? "warning" : "info"} className="mt-4 text-left">{isOffline ? "Demo ticket — QR check-in is not available in the offline demo." : <>Ticket code <span className="font-mono font-medium">{s.eventRegs[t.slug]?.ticketCode}</span>. Show this QR code at check-in.</>}</Alert>
          </div>
        )}
      </Modal>
    </>
  );
}

// ───────── Awards
export function MyAwardsPage() {
  const { s, myBiz } = useMe();
  const { awardCategories, awardEdition } = useCatalog();
  const [del, setDel] = useState<string | null>(null);
  const steps = ["Submitted", "Eligibility check", "Under review", "Shortlisted", "Finalist"];
  return (
    <>
      <PageHeader title="Awards" description={`Your nominations for the National Youth Startup Awards ${awardEdition.year}.`} actions={<Button href="/awards/nominate"><Trophy className="size-4" /> New nomination</Button>} />
      {s.awardApps.length ? (
        <div className="space-y-4">
          {s.awardApps.map((a) => {
            const b = myBiz.find((x) => x.id === a.businessId);
            const c = awardCategories.find((x) => x.id === a.categoryId);
            const at = steps.indexOf(a.status);
            return (
              <Card key={a.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><p className="eyebrow">{c?.name}</p><p className="mt-1 text-lg font-semibold">{b?.name}</p><p className="text-sm text-ink-500">Submitted {formatDate(a.submitted)} · COI declared</p></div>
                  <Button variant="ghost" size="sm" onClick={() => setDel(a.id)}>Withdraw</Button>
                </div>
                <ol className="mt-5 grid grid-cols-5 gap-2">
                  {steps.map((st, i) => (
                    <li key={st}><div className={cn("h-1.5 rounded-full", i <= at ? "bg-brand-600" : "bg-ink-200")} /><p className={cn("mt-2 text-xs", i === at ? "font-medium text-ink-900" : "text-ink-500")}>{st}</p></li>
                  ))}
                </ol>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState icon={Trophy} title="No nominations yet" body={`Nominations for ${awardEdition.year} are ${awardEdition.status ? awardEdition.status.toLowerCase() : "not open yet"}${awardEdition.timeline.find((t) => /close/i.test(t.label)) ? ` until ${formatDate(awardEdition.timeline.find((t) => /close/i.test(t.label))!.date, "en", false)}` : ""}.`} action={<Button href="/awards/nominate">Submit a nomination</Button>} />
      )}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={() => void actions.withdrawAward(del!).then((r) => r.ok && toast("Nomination withdrawn"))} title="Withdraw nomination?" body="This removes your nomination from review. You can resubmit before the deadline." confirmLabel="Withdraw" danger />
    </>
  );
}

// ───────── Opportunities & saved
export function MyOpportunitiesPage() {
  const s = useDemo((s) => s);
  const { opportunities } = useCatalog();
  const applied = Object.entries(s.oppApplied);
  return (
    <>
      <PageHeader title="Opportunities" description="Track where you've applied and what you've saved." actions={<Button href="/opportunities" variant="outline">Browse all</Button>} />
      <Card className="mb-6">
        <CardHeader title="Application tracker" />
        {applied.length ? (
          <Table head={["Opportunity", "Organisation", "Deadline", "Status"]}>
            {applied.map(([slug, st]) => { const o = opportunities.find((x) => x.slug === slug); if (!o) return null; return <tr key={slug}><Td><Link href={`/opportunities/${slug}`} className="font-medium hover:text-brand-800">{o.title}</Link></Td><Td className="text-ink-500">{o.org}</Td><Td>{formatDate(o.deadline)}</Td><Td><Badge tone="blue">{st}</Badge></Td></tr>; })}
          </Table>
        ) : <p className="p-5 text-sm text-ink-500">No applications tracked yet.</p>}
      </Card>
      <h2 className="mb-4 font-semibold">Saved</h2>
      {s.savedOpps.length ? <div className="grid gap-5 md:grid-cols-3">{opportunities.filter((o) => s.savedOpps.includes(o.slug)).map((o) => <OpportunityCard key={o.id} o={o} />)}</div> : <EmptyState icon={Bookmark} title="Nothing saved" body="Save opportunities to review later." />}
    </>
  );
}

export function SavedPage() {
  const s = useDemo((s) => s);
  const { opportunities, founders } = useCatalog();
  return (
    <>
      <PageHeader title="Saved items" description="Opportunities and founders you follow." />
      <h2 className="mb-4 font-semibold">Opportunities</h2>
      {s.savedOpps.length ? <div className="grid gap-5 md:grid-cols-3">{opportunities.filter((o) => s.savedOpps.includes(o.slug)).map((o) => <OpportunityCard key={o.id} o={o} />)}</div> : <EmptyState icon={Bookmark} title="No saved opportunities" body="Use the bookmark icon on any opportunity." />}
      <h2 className="mt-10 mb-4 font-semibold">Following</h2>
      <Card className="divide-y divide-ink-100">{founders.filter((f) => s.follows.includes(f.id)).map((f) => <Link key={f.id} href={`/founders/${f.slug}`} className="flex items-center gap-3 px-5 py-3 hover:bg-ink-50"><Avatar name={f.name} size={34} /><div><p className="text-sm font-medium">{f.name}</p><p className="text-xs text-ink-500">{f.headline}</p></div></Link>)}</Card>
    </>
  );
}

// ───────── Notifications
export function NotificationsPage() {
  const s = useDemo((s) => s);
  const [tab, setTab] = useState<"all" | "unread">("all");
  const list = s.notifications.filter((n) => tab === "all" || !n.read);
  return (
    <>
      <PageHeader title="Notifications" actions={<Button variant="outline" onClick={() => { actions.markAllRead(); toast("All marked as read"); }}><CheckCheck className="size-4" /> Mark all as read</Button>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "all", label: "All", count: s.notifications.length }, { value: "unread", label: "Unread", count: s.notifications.filter((n) => !n.read).length }]} />
      <Card className="mt-6">
        {list.length ? (
          <ul className="divide-y divide-ink-100">
            {list.map((n) => (
              <li key={n.id} className={cn("flex gap-4 px-5 py-4", !n.read && "bg-brand-50/40")}>
                <span className={cn("mt-2 size-2 shrink-0 rounded-full", n.read ? "bg-ink-200" : "bg-signal")} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{n.title}</p>
                  <p className="text-sm text-ink-500">{n.body}</p>
                  <p className="mt-1 text-xs text-ink-400">{formatDate(n.time)} · {n.kind}</p>
                </div>
                <div className="flex shrink-0 gap-1">
                  {n.href && <Button variant="ghost" size="sm" href={n.href} onClick={() => actions.markRead(n.id)}>Open</Button>}
                  {!n.read && <Button variant="ghost" size="sm" onClick={() => actions.markRead(n.id)}>Mark read</Button>}
                </div>
              </li>
            ))}
          </ul>
        ) : <div className="p-5"><EmptyState icon={Bell} title="You're all caught up" body="New activity will appear here." /></div>}
      </Card>
    </>
  );
}

// ───────── Settings
export function SettingsPage() {
  const s = useDemo((s) => s);
  const router = useRouter();
  const [resetOpen, setResetOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "" });
  const [pwErr, setPwErr] = useState<Record<string, string>>({});
  const p = currentPersona(s);
  const prefs = [["connection", "Connection requests"], ["event", "Event reminders"], ["mentorship", "Mentorship updates"], ["award", "Award status changes"], ["opportunity", "New opportunities"], ["announcement", "Organisational announcements"]];
  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Account" />
          <div className="space-y-4 p-5">
            <Field label="Email"><Input value={p?.email ?? ""} readOnly /></Field>
            <Field label="Language">
              <Segmented value={s.lang} onChange={(v) => actions.setLang(v)} options={[{ value: "en", label: "English" }, { value: "bn", label: "বাংলা" }]} />
            </Field>
            <Button variant="outline" onClick={() => (isOffline ? toast("Password change is simulated", "The offline demo has no server.", "info") : setPwOpen(true))}><Shield className="size-4" /> Change password</Button>
          </div>
        </Card>
        <Card>
          <CardHeader title="Notification preferences" description="In-app notifications are always on for safety alerts." />
          <div className="divide-y divide-ink-100 px-5">
            {prefs.map(([k, l]) => <Switch key={k} checked={!!s.notifPrefs[k]} onChange={(v) => actions.setNotifPref(k, v)} label={l} />)}
            <Switch checked={!!s.notifPrefs.email} onChange={(v) => { actions.setNotifPref("email", v); if (v) toast("Preference saved", "Emails are sent once the platform's email provider is enabled.", "info"); }} label="Also send by email" description="Requires email provider configuration" />
          </div>
        </Card>
        <PrivacyCard />
        <Card>
          <CardHeader title="Data" />
          <div className="space-y-3 p-5 text-sm text-ink-700">
            <p>Export or delete your data at any time.</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => { if (isOffline) { const blob = new Blob([JSON.stringify(s, null, 2)], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "ysb-demo-data.json"; a.click(); } else download("/me/export", "ysb-my-data.json").catch((e) => toast("Export failed", e.message, "error")); }}><Download className="size-4" /> {isOffline ? "Export my demo data" : "Export my data"}</Button>
              {isOffline && <Button variant="ghost" className="text-red-600" onClick={() => setResetOpen(true)}>Reset demo data</Button>}
              {!isOffline && <DeleteAccount />}
            </div>
          </div>
        </Card>
        {!isOffline && <SecurityCard />}
      </div>
      <ConfirmDialog open={resetOpen} onClose={() => setResetOpen(false)} onConfirm={() => { actions.resetDemo(); router.replace("/login"); }} title="Reset demo data?" body="This clears every demo change saved in this browser and signs you out." confirmLabel="Reset" danger />
      <Modal
        open={pwOpen}
        onClose={() => setPwOpen(false)}
        title="Change password"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setPwOpen(false)}>Cancel</Button>
            <Button
              onClick={async () => {
                if (pw.next.length < 8) return setPwErr({ newPassword: "Use at least 8 characters" });
                const r = await actions.changePassword(pw.current, pw.next);
                if (!r.ok) return setPwErr(r.fields ?? { currentPassword: r.error });
                setPwOpen(false);
                setPw({ current: "", next: "" });
                setPwErr({});
                toast("Password changed", "Other devices have been signed out.");
              }}
            >
              Update password
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Current password" error={pwErr.currentPassword}><Input type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></Field>
          <Field label="New password" error={pwErr.newPassword} hint="8+ characters"><Input type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></Field>
        </div>
      </Modal>
    </>
  );
}

