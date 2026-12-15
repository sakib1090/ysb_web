"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, Bookmark, BookmarkCheck, CalendarDays, Clock, MapPin, UserPlus, UserCheck, Users, Hourglass, ArrowUpRight, Check } from "lucide-react";
import {
  dateParts, daysUntil, formatBDT, formatDate, placeLabel, stageLabels, verificationLabels,
  type Business, type Founder, type Mentor, type Opportunity, type Stage, type Story, type VerificationStatus, type YsbEvent,
} from "@ysb/shared";
import { cn } from "@/lib/cn";
import { actions, currentPersona, demoMode, toast, useCatalog, useDemo } from "@/lib/store";
import { Avatar, Badge, Button, Card, Logo } from "./primitives";

export function VerificationBadge({ status, compact }: { status: VerificationStatus; compact?: boolean }) {
  if (status === "verified")
    return (
      <span title="Verified by YSB: identity or registration documents reviewed by an authorised administrator. Not a certification of financial or legal standing." className="inline-flex items-center gap-1 text-xs font-medium text-brand-700">
        <BadgeCheck className="size-4 fill-brand-600 text-white" />
        {!compact && "Verified"}
      </span>
    );
  if (compact) return null;
  const tone = status === "rejected" ? "red" : status === "more_info" ? "amber" : status === "not_submitted" ? "neutral" : "amber";
  return <Badge tone={tone}>{verificationLabels[status]}</Badge>;
}

export function StageBadge({ stage }: { stage: Stage }) {
  return <Badge tone="outline">{stageLabels[stage]}</Badge>;
}

/** Generated cover — quiet delta lines on a tinted ground. Placeholder for real photography. */
export function Cover({ seed, className, dark }: { seed: string; className?: string; dark?: boolean }) {
  const h = [...seed].reduce((a, c) => a + c.charCodeAt(0), 0);
  const grounds = dark ? ["#14532D", "#101828", "#0B3A1F"] : ["#ECF5EF", "#EEF2F6", "#F3F1EA", "#E8F1EC"];
  const g = grounds[h % grounds.length];
  const stroke = dark ? "#86EFAC" : "#15803D";
  return (
    <div className={cn("relative overflow-hidden", className)} style={{ background: g }} aria-hidden>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 400 160" preserveAspectRatio="xMidYMid slice" fill="none">
        {Array.from({ length: 7 }, (_, i) => (
          <path key={i} d={`M-20 ${20 + i * 22 + (h % 9)} C 90 ${(i * 31 + h) % 60}, 180 ${80 + ((i * 17 + h) % 70)}, 420 ${10 + i * 24}`} stroke={stroke} strokeOpacity={dark ? 0.22 : 0.14 + (i % 3) * 0.04} strokeWidth="1" />
        ))}
        <circle cx={330 + (h % 40)} cy={36 + (h % 30)} r="7" fill={dark ? "#E0322F" : "#15803D"} fillOpacity={dark ? 0.9 : 0.12} />
      </svg>
    </div>
  );
}

export function ConnectButton({ founder, size = "sm", full }: { founder: Founder; size?: "sm" | "md"; full?: boolean }) {
  const router = useRouter();
  const s = useDemo((s) => ({ persona: currentPersona(s), conn: s.connections[founder.id] }));
  if (s.persona?.founderId === founder.id) return <Badge tone="green">You</Badge>;
  const state = s.conn;
  const onClick = () => {
    if (!s.persona) {
      toast("Log in to connect", demoMode ? "Use a demo account to try networking." : "Create a free account or log in to connect with founders.", "info");
      router.push("/login");
      return;
    }
    if (state === "pending") {
      actions.cancelConnect(founder.id);
      toast("Request withdrawn");
    } else if (state !== "accepted") {
      actions.connect(founder.id);
      toast(`Request sent to ${founder.name}`, "They'll see it in their network inbox.");
    }
  };
  return (
    <Button size={size} variant={state === "accepted" ? "secondary" : state === "pending" ? "outline" : "primary"} onClick={onClick} className={full ? "w-full" : ""} aria-label={`Connect with ${founder.name}`}>
      {state === "accepted" ? <UserCheck className="size-4" /> : state === "pending" ? <Hourglass className="size-4" /> : <UserPlus className="size-4" />}
      {state === "accepted" ? "Connected" : state === "pending" ? "Pending" : "Connect"}
    </Button>
  );
}

export function FounderCard({ f }: { f: Founder }) {
  const { businesses } = useCatalog();
  const biz = f.businessIds.map((id) => businesses.find((b) => b.id === id)).filter(Boolean) as Business[];
  return (
    <Card interactive className="group flex flex-col p-5">
      <div className="flex items-start gap-3.5">
        <Avatar name={f.name} size={48} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <Link href={`/founders/${f.slug}`} className="truncate font-semibold tracking-tight text-ink-900 after:absolute after:inset-0 group-hover:text-brand-800">
              {f.name}
            </Link>
            <VerificationBadge status={f.verification} compact />
          </div>
          <p className="line-clamp-1 text-sm text-ink-500">{f.headline}</p>
        </div>
      </div>
      <p className="mt-4 line-clamp-2 text-sm leading-relaxed text-ink-700">{f.bio}</p>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {biz[0] && <Badge tone="green">{biz[0].category}</Badge>}
        <Badge tone="outline">{f.founderType}</Badge>
        {biz.length > 1 && <Badge tone="neutral">+{biz.length - 1} venture</Badge>}
      </div>
      <div className="mt-auto flex items-center justify-between gap-3 border-t border-ink-100 pt-4 mt-5">
        <span className="flex min-w-0 items-center gap-1 text-xs text-ink-500">
          <MapPin className="size-3.5 shrink-0" />
          <span className="truncate">{placeLabel(f.districtId)}</span>
        </span>
        <div className="relative z-10">
          <ConnectButton founder={f} />
        </div>
      </div>
    </Card>
  );
}

export function BusinessCard({ b, href }: { b: Business; href?: string }) {
  return (
    <Card interactive className="group relative flex flex-col overflow-hidden">
      <Cover seed={b.slug} className="h-20" />
      <div className="flex flex-1 flex-col p-5 pt-0">
        <div className="-mt-6 flex items-end justify-between">
          <Logo name={b.name} size={48} className="ring-4 ring-white" />
          <VerificationBadge status={b.verification} compact />
        </div>
        <Link href={href ?? `/startups/${b.slug}`} className="mt-3 font-semibold tracking-tight text-ink-900 after:absolute after:inset-0 group-hover:text-brand-800">
          {b.name}
        </Link>
        <p className="text-sm text-ink-500">{b.tagline}</p>
        <div className="mt-4 flex flex-wrap gap-1.5">
          <Badge tone="green">{b.category}</Badge>
          <StageBadge stage={b.stage} />
        </div>
        <div className="mt-auto flex items-center gap-1 pt-4 text-xs text-ink-500">
          <MapPin className="size-3.5" /> {placeLabel(b.districtId)} · Est. {b.founded}
        </div>
      </div>
    </Card>
  );
}

export function MentorCard({ m }: { m: Mentor }) {
  const avail = { open: ["green", "Accepting requests"], limited: ["amber", "Limited availability"], paused: ["neutral", "Not accepting now"] } as const;
  return (
    <Card interactive className="group relative flex flex-col p-5">
      <div className="flex items-start gap-3.5">
        <Avatar name={m.name} size={48} />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Link href={`/mentors/${m.slug}`} className="font-semibold tracking-tight after:absolute after:inset-0 group-hover:text-brand-800">
              {m.name}
            </Link>
            {m.verified && <VerificationBadge status="verified" compact />}
          </div>
          <p className="text-sm text-ink-500">
            {m.title} · {m.org}
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {m.expertise.map((e) => (
          <Badge key={e} tone="outline">
            {e}
          </Badge>
        ))}
      </div>
      <div className="mt-auto flex items-center justify-between border-t border-ink-100 pt-4 mt-5 text-xs">
        <Badge tone={avail[m.availability][0]}>{avail[m.availability][1]}</Badge>
        <span className="text-ink-500">{m.years} yrs · {m.sessions} sessions</span>
      </div>
    </Card>
  );
}

export function EventCard({ e, horizontal }: { e: YsbEvent; horizontal?: boolean }) {
  const { day, month } = dateParts(e.date);
  const reg = useDemo((s) => s.eventRegs[e.slug]);
  const past = daysUntil(e.date) < 0;
  const full = e.registered >= e.capacity;
  return (
    <Card interactive className={cn("group relative flex overflow-hidden", horizontal ? "flex-row" : "flex-col")}>
      <div className={cn("flex shrink-0 flex-col items-center justify-center border-ink-100 bg-ink-50", horizontal ? "w-20 border-r" : "flex-row justify-start gap-3 border-b px-5 py-3")}>
        <span className="text-[11px] font-semibold tracking-wider text-signal">{month}</span>
        <span className={cn("font-semibold tracking-tight tabular-nums", horizontal ? "text-2xl" : "text-lg")}>{day}</span>
        {!horizontal && <span className="ml-auto text-xs text-ink-500">{e.type}</span>}
      </div>
      <div className="flex min-w-0 flex-1 flex-col p-5">
        {horizontal && <p className="eyebrow mb-1 !text-ink-500">{e.type}</p>}
        <Link href={`/events/${e.slug}`} className="font-semibold leading-snug tracking-tight after:absolute after:inset-0 group-hover:text-brand-800">
          {e.title}
        </Link>
        <div className="mt-2 space-y-1 text-sm text-ink-500">
          <p className="flex items-center gap-1.5">
            <Clock className="size-3.5" /> {e.time}
          </p>
          <p className="flex items-center gap-1.5">
            <MapPin className="size-3.5" /> {e.mode === "Online" ? "Online" : placeLabel(e.districtId)} · {e.mode}
          </p>
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
          {reg && reg.status !== "Cancelled" ? (
            <Badge tone="green">
              <Check className="size-3" /> {reg.status}
            </Badge>
          ) : past ? (
            <Badge>Past event</Badge>
          ) : full ? (
            <Badge tone="amber">Waitlist open</Badge>
          ) : (
            <Badge tone="outline">{e.capacity - e.registered} seats left</Badge>
          )}
          <span className="text-xs text-ink-500">{e.feeBDT ? formatBDT(e.feeBDT) : "Free"}</span>
        </div>
      </div>
    </Card>
  );
}

export function SaveOppButton({ slug }: { slug: string }) {
  const saved = useDemo((s) => s.savedOpps.includes(slug));
  const loggedIn = useDemo((s) => !!s.me);
  return (
    <button
      type="button"
      onClick={() => {
        if (!loggedIn) return void toast("Log in to save opportunities", undefined, "info");
        actions.toggleSaveOpp(slug);
        toast(saved ? "Removed from saved" : "Saved to your dashboard");
      }}
      aria-label={saved ? "Unsave" : "Save"}
      className={cn("relative z-10 rounded-lg p-1.5 transition hover:bg-ink-100", saved ? "text-brand-700" : "text-ink-400")}
    >
      {saved ? <BookmarkCheck className="size-5" /> : <Bookmark className="size-5" />}
    </button>
  );
}

export function OpportunityCard({ o }: { o: Opportunity }) {
  const d = daysUntil(o.deadline);
  return (
    <Card interactive className="group relative flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <Badge tone={o.type === "Grant" || o.type === "Competition" ? "green" : "outline"}>{o.type}</Badge>
        <SaveOppButton slug={o.slug} />
      </div>
      <Link href={`/opportunities/${o.slug}`} className="mt-3 font-semibold leading-snug tracking-tight after:absolute after:inset-0 group-hover:text-brand-800">
        {o.title}
      </Link>
      <p className="mt-1 text-sm text-ink-500">{o.org}</p>
      <p className="mt-3 line-clamp-2 text-sm text-ink-700">{o.description}</p>
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-ink-100 pt-4 mt-5 text-xs">
        <span className="flex items-center gap-1 text-ink-500">
          <CalendarDays className="size-3.5" /> {o.status === "Closed" ? "Closed" : `Due ${formatDate(o.deadline)}`}
        </span>
        {o.status === "Closed" ? <Badge>Closed</Badge> : d <= 21 ? <Badge tone="amber">{d} days left</Badge> : o.amountBDT ? <span className="font-medium text-ink-900">{formatBDT(o.amountBDT)}</span> : null}
      </div>
    </Card>
  );
}

export function StoryCard({ s, large }: { s: Story; large?: boolean }) {
  return (
    <article className="group relative flex flex-col">
      <Cover seed={s.slug} dark={large} className={cn("rounded-[var(--radius-card)] border border-ink-200", large ? "aspect-[16/10]" : "aspect-[16/9]")} />
      <p className="eyebrow mt-4">{s.category}</p>
      <Link href={`/stories/${s.slug}`} className={cn("mt-1.5 font-semibold leading-snug tracking-tight text-ink-900 after:absolute after:inset-0 group-hover:text-brand-800", large ? "text-2xl" : "text-lg")}>
        {s.title}
      </Link>
      <p className="mt-2 line-clamp-2 text-sm text-ink-500">{s.excerpt}</p>
      <p className="mt-3 text-xs text-ink-400">
        {formatDate(s.date)} · {s.minutes} min read
      </p>
    </article>
  );
}

export function SectionHeader({ index, eyebrow, title, body, action, className }: { index?: string; eyebrow?: React.ReactNode; title?: React.ReactNode; body?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-6 md:flex-row md:items-end md:justify-between", className)}>
      <div className="max-w-2xl">
        {(eyebrow || index) && (
          <p className="eyebrow flex items-center gap-3">
            {index && <span className="tabular-nums text-ink-400">{index}</span>}
            {index && <span className="h-px w-8 bg-ink-300" />}
            {eyebrow}
          </p>
        )}
        {title && <h2 className="mt-3 text-balance text-3xl font-semibold tracking-[-0.025em] text-ink-900 md:text-[40px] md:leading-[1.1]">{title}</h2>}
        {body && <p className="mt-3 text-[17px] leading-relaxed text-ink-500">{body}</p>}
      </div>
      {action}
    </div>
  );
}

export function ArrowLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:text-brand-800", className)}>
      {children}
      <ArrowUpRight className="size-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
    </Link>
  );
}

export function MemberCount({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs text-ink-500">
      <Users className="size-3.5" /> {n.toLocaleString("en-IN")} members
    </span>
  );
}

export function useFeaturedBusinesses() {
  return useCatalog().businesses.filter((b) => b.featured);
}
