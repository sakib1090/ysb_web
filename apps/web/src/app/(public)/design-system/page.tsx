"use client";
import { useState } from "react";
import { Plus, Search, Download, Users } from "lucide-react";
import { colors, typography, breakpoints, radii } from "@ysb/shared";
import { PageHero } from "@/components/site/page-hero";
import { Alert, Avatar, Badge, Button, Card, CardHeader, Checkbox, ConfirmDialog, Dropdown, EmptyState, Field, Input, MenuItem, Modal, Pagination, Progress, Segmented, Select, Skeleton, Stat, Switch, Table, Tabs, Td, Textarea } from "@/components/ui/primitives";
import { BarChart, HBarList, LineChart, StackBar } from "@/components/ui/charts";
import { StageBadge, VerificationBadge } from "@/components/ui/domain";
import { Mark } from "@/components/site/brand";
import { toast } from "@/lib/store";

function Section({ id, title, children, note }: { id: string; title: string; children: React.ReactNode; note?: string }) {
  return (
    <section id={id} className="border-t border-ink-200 py-12">
      <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          {note && <p className="mt-1 text-sm text-ink-500">{note}</p>}
        </div>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  );
}

const swatches: [string, string, string][] = [
  ["Primary green", colors.brand[600], "brand-600"], ["Deep green", colors.brand[800], "brand-800"], ["Light green", colors.brand[50], "brand-50"], ["Dark navy", colors.navy, "navy"],
  ["Text secondary", colors.ink[500], "ink-500"], ["Border", colors.border, "ink-200"], ["Background", colors.background, "ink-50"], ["White", colors.white, "white"],
  ["Success", colors.success, "—"], ["Warning", colors.warning, "—"], ["Error", colors.error, "—"], ["Signal (flag red)", colors.signal, "signal"],
];

export default function DesignSystem() {
  const [tab, setTab] = useState<"one" | "two" | "three">("one");
  const [seg, setSeg] = useState<"a" | "b">("a");
  const [sw, setSw] = useState(true);
  const [cb, setCb] = useState(false);
  const [modal, setModal] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [page, setPage] = useState(2);
  return (
    <>
      <PageHeroWrap />
      <div className="container-page pb-20">
        <Section id="principles" title="Principles">
          <div className="grid gap-4 md:grid-cols-3">
            {[["Institutional, not corporate", "Editorial typography, generous whitespace, thin rules and numbered sections signal a serious national organisation."], ["The delta motif", "Thin river lines reference Bangladesh's delta. Used quietly on covers and dark bands — never as decoration on data."], ["One accent, used sparingly", "Green carries the brand. The flag's red disc appears only as a small signal: the logo sun, dates, unread dots."]].map(([t, b]) => (
              <Card key={t} className="p-5"><p className="font-semibold">{t}</p><p className="mt-1 text-sm text-ink-500">{b}</p></Card>
            ))}
          </div>
        </Section>
        <Section id="brand" title="Brand mark" note="Sprouting “Y” + rising sun">
          <div className="flex flex-wrap items-center gap-6">
            <Mark size={64} />
            <div className="rounded-xl bg-brand-800 p-3"><Mark size={64} inverted /></div>
            <Mark size={32} />
          </div>
        </Section>
        <Section id="colors" title="Colour" note="Tokens live in packages/shared/src/tokens.ts and are mirrored in Tailwind @theme.">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {swatches.map(([n, hex, tw]) => (
              <div key={n} className="overflow-hidden rounded-xl border border-ink-200 bg-white">
                <div className="h-16" style={{ background: hex }} />
                <div className="p-3 text-xs"><p className="font-medium text-ink-900">{n}</p><p className="text-ink-500">{hex} · {tw}</p></div>
              </div>
            ))}
          </div>
        </Section>
        <Section id="type" title="Typography" note="Inter (English) · Hind Siliguri (বাংলা)">
          <div className="space-y-4">
            {Object.entries(typography.scale).map(([k, v]) => (
              <div key={k} className="flex items-baseline gap-6 border-b border-ink-100 pb-3">
                <span className="w-20 shrink-0 text-xs text-ink-500">{k} · {v.size}px</span>
                <span style={{ fontSize: v.size, lineHeight: `${v.line}px`, fontWeight: Number(v.weight), letterSpacing: v.tracking / 10 + "px" }} className="truncate">Where young ideas become ventures</span>
              </div>
            ))}
            <p className="font-bn text-2xl">যেখানে তরুণদের আইডিয়া হয়ে ওঠে উদ্যোগ — ৳১৫,০০,০০০</p>
          </div>
        </Section>
        <Section id="spacing" title="Spacing, radius, breakpoints">
          <div className="flex flex-wrap items-end gap-3">{[4, 8, 12, 16, 24, 32, 48, 64].map((n) => <div key={n} className="text-center text-xs text-ink-500"><div className="mb-1 bg-brand-200" style={{ width: n, height: n }} />{n}</div>)}</div>
          <div className="mt-6 flex flex-wrap gap-3">{Object.entries(radii).map(([k, v]) => <div key={k} className="flex size-20 items-center justify-center border border-ink-300 bg-white text-xs" style={{ borderRadius: Math.min(v, 40) }}>{k} {v}</div>)}</div>
          <p className="mt-6 text-sm text-ink-500">Breakpoints: {Object.entries(breakpoints).map(([k, v]) => `${k} ${v}px`).join(" · ")}</p>
        </Section>
        <Section id="buttons" title="Buttons">
          <div className="flex flex-wrap items-center gap-3">
            <Button>Primary</Button><Button variant="outline">Outline</Button><Button variant="secondary">Secondary</Button><Button variant="ghost">Ghost</Button><Button variant="dark">Dark</Button><Button variant="danger">Danger</Button><Button variant="link">Link</Button><Button disabled>Disabled</Button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3"><Button size="sm"><Plus className="size-4" /> Small</Button><Button size="lg">Large</Button><Button size="icon" variant="outline" aria-label="Download"><Download className="size-4" /></Button></div>
        </Section>
        <Section id="forms" title="Inputs & controls">
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="Text input" hint="Helpful hint text"><Input placeholder="Placeholder" /></Field>
            <Field label="With error" error="This field is required"><Input aria-invalid /></Field>
            <Field label="Select"><Select><option>Dhaka</option><option>Chattogram</option></Select></Field>
            <Field label="Search"><div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" /><Input className="pl-9" placeholder="Search" /></div></Field>
            <div className="md:col-span-2"><Field label="Textarea"><Textarea /></Field></div>
            <Switch checked={sw} onChange={setSw} label="Switch" description="With description" />
            <div className="pt-3"><Checkbox checked={cb} onChange={setCb} label="Checkbox with label" /></div>
          </div>
        </Section>
        <Section id="badges" title="Badges & status">
          <div className="flex flex-wrap gap-2"><Badge>Neutral</Badge><Badge tone="green">Green</Badge><Badge tone="amber">Amber</Badge><Badge tone="red">Red</Badge><Badge tone="blue">Blue</Badge><Badge tone="navy">Navy</Badge><Badge tone="outline">Outline</Badge></div>
          <div className="mt-4 flex flex-wrap items-center gap-3"><VerificationBadge status="verified" /><VerificationBadge status="pending" /><VerificationBadge status="more_info" /><VerificationBadge status="rejected" /><StageBadge stage="seed" /></div>
        </Section>
        <Section id="nav" title="Tabs, segmented, dropdown, pagination">
          <Tabs value={tab} onChange={setTab} tabs={[{ value: "one", label: "Overview" }, { value: "two", label: "Members", count: 12 }, { value: "three", label: "Reports" }]} />
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Segmented value={seg} onChange={setSeg} options={[{ value: "a", label: "Grid" }, { value: "b", label: "List" }]} />
            <Dropdown align="left" trigger={<Button variant="outline">Dropdown</Button>}>{(close) => <><MenuItem onClick={close} icon={Users}>Menu item</MenuItem><MenuItem onClick={close} danger>Destructive</MenuItem></>}</Dropdown>
          </div>
          <Pagination page={page} pages={5} onChange={setPage} />
        </Section>
        <Section id="feedback" title="Alerts, modals, toasts">
          <div className="grid gap-3 md:grid-cols-2"><Alert tone="info" title="Info">Neutral guidance.</Alert><Alert tone="success" title="Success">Action completed.</Alert><Alert tone="warning" title="Warning">Check before continuing.</Alert><Alert tone="error" title="Error">Something went wrong.</Alert></div>
          <div className="mt-4 flex flex-wrap gap-3"><Button variant="outline" onClick={() => setModal(true)}>Open modal</Button><Button variant="outline" onClick={() => setConfirm(true)}>Confirm dialog</Button><Button variant="outline" onClick={() => toast("Toast notification", "Appears bottom-right for 4 seconds.")}>Show toast</Button></div>
          <Modal open={modal} onClose={() => setModal(false)} title="Modal title" description="Supporting description" footer={<Button onClick={() => setModal(false)}>Done</Button>}><p className="text-sm text-ink-700">Modals trap focus, close on Escape and become bottom sheets on mobile.</p></Modal>
          <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={() => toast("Confirmed")} title="Delete this item?" body="Destructive actions always ask for confirmation." confirmLabel="Delete" danger />
        </Section>
        <Section id="cards" title="Cards, stats, tables, states">
          <div className="grid gap-4 md:grid-cols-3"><Stat label="Members" value="18,420" delta="+9%" hint="vs last month" /><Card className="p-5"><div className="flex items-center gap-3"><Avatar name="Nusrat Jahan" /><div><p className="font-medium">Card</p><p className="text-sm text-ink-500">14px radius, 1px border</p></div></div></Card><Card interactive className="p-5"><p className="font-medium">Interactive card</p><p className="text-sm text-ink-500">Hover to lift</p></Card></div>
          <Card className="mt-4"><CardHeader title="Table" /><Table head={["Name", "Status", "Progress"]}><tr><Td>KrishiLink</Td><Td><Badge tone="green">Verified</Badge></Td><Td><Progress value={72} className="w-40" /></Td></tr><tr><Td>Sutoli Collective</Td><Td><Badge tone="amber">Under review</Badge></Td><Td><Progress value={30} className="w-40" /></Td></tr></Table></Card>
          <div className="mt-4 grid gap-4 md:grid-cols-2"><EmptyState icon={Users} title="Empty state" body="Explain what goes here and offer the next step." action={<Button size="sm">Primary action</Button>} /><Card className="space-y-3 p-5"><p className="text-sm font-medium">Loading skeleton</p><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4" /><Skeleton className="h-24" /></Card></div>
        </Section>
        <Section id="charts" title="Data visualisation" note="One hue for magnitude; direct labels; part-to-whole as stacked bar, never pie.">
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="p-5"><BarChart data={[{ label: "Jun", value: 40 }, { label: "Jul", value: 55 }, { label: "Aug", value: 48 }, { label: "Sep", value: 70 }]} highlight="Sep" /></Card>
            <Card className="p-5"><LineChart data={[{ label: "Q1", value: 120 }, { label: "Q2", value: 180 }, { label: "Q3", value: 160 }, { label: "Q4", value: 240 }]} /></Card>
            <Card className="p-5"><HBarList data={[{ label: "Dhaka", value: 64 }, { label: "Chattogram", value: 30 }, { label: "Rajshahi", value: 22 }]} /></Card>
            <Card className="p-5"><StackBar data={[{ label: "Students", value: 60 }, { label: "Founders", value: 25 }, { label: "Mentors", value: 5 }, { label: "Other", value: 10 }]} /></Card>
          </div>
        </Section>
      </div>
    </>
  );
}

function PageHeroWrap() {
  return <PageHero eyebrow="Design system" title="YSB design language" body="Shared tokens power both the Next.js web app and the Expo mobile app. Every component below is live." crumbs={[{ label: "Design system" }]} />;
}
