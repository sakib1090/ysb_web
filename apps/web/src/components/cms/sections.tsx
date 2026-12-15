/**
 * Renders CMS sections with the website's own layouts. Section data comes from the CMS (already cleaned on the
 * server); live sections read the platform catalog. Text fields with a Bangla twin switch with the language.
 * Server component: Markdown is rendered here with raw HTML disabled (@ysb/core/cms/markdown).
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, BadgeCheck, ChevronDown, Download, Eye, Landmark, MapPin, Network, Quote, Scale, Target, Trophy, UserRound, Users } from "lucide-react";
import { CmsIcon } from "@ysb/ui/icons";
import { divisions, districtById, formatDate, daysUntil, placeLabel, verificationLabels, type Catalog, type PublicPage, type Section } from "@ysb/shared";
import { renderMarkdown } from "@ysb/core/cms/markdown";
import type { PageModules } from "@/lib/cms";
import { Alert, Avatar, Badge, Button, Card, CardHeader, Logo, Table, Td } from "@/components/ui/primitives";
import { BusinessCard, Cover, EventCard, FounderCard, OpportunityCard, SectionHeader, ArrowLink, StoryCard, VerificationBadge } from "@/components/ui/domain";
import { CountUp, Reveal } from "@/components/ui/motion";
import { PageHero } from "@/components/site/page-hero";
import { cn } from "@/lib/cn";
import { L, LHtml } from "./l";
import { AppSection } from "./app-sections";

type D = Record<string, unknown>;
type Ctx = { page: PublicPage; modules: PageModules; catalog: Catalog; first: boolean };

const str = (d: D, k: string) => (typeof d[k] === "string" ? (d[k] as string) : "");
const list = (d: D, k: string) => (Array.isArray(d[k]) ? (d[k] as D[]) : []);
/** Text with its optional Bangla twin. */
const tx = (d: D, k: string): ReactNode => {
  const en = str(d, k);
  const bn = str(d, `${k}_bn`);
  return bn ? <L en={en} bn={bn} /> : en;
};
const Md = ({ d, k, className }: { d: D; k: string; className?: string }) => {
  const en = renderMarkdown(str(d, k));
  const bn = str(d, `${k}_bn`) ? renderMarkdown(str(d, `${k}_bn`)) : undefined;
  return <LHtml en={en} bn={bn} className={cn("prose-ysb", className)} />;
};
const Icon = CmsIcon;

/** Fill awards placeholders like {award.name} in page header text. */
const fillAward = (text: string, c: Catalog) => {
  const e = c.awardEdition?.name ? c.awardEdition : undefined;
  // No edition loaded (none set up yet, or the database is unreachable): keep the name, drop year/status lines.
  if (!e && /\{award\.(year|status)\}/.test(text)) return "";
  return text.replace(/\{award\.(name|year|status)\}/g, (_, k: "name" | "year" | "status") => (e ? String(e[k] ?? "") : k === "name" ? "National Youth Startup Awards" : ""));
};

function Buttons({ items, dark, className }: { items: D[]; dark?: boolean; className?: string }) {
  if (!items.length) return null;
  return (
    <div className={cn("flex flex-wrap gap-3", className)}>
      {items.map((b, i) => {
        const outline = str(b, "style") === "outline";
        return (
          <Button
            key={i}
            href={str(b, "href") || "#"}
            variant={outline ? "outline" : "primary"}
            className={dark ? (outline ? "border-white/25 bg-transparent text-white hover:bg-white/10" : "bg-white text-brand-800 hover:bg-brand-50") : undefined}
          >
            {tx(b, "label")}
          </Button>
        );
      })}
    </div>
  );
}

function Heading({ d, link }: { d: D; link?: boolean }) {
  const href = str(d, "linkHref");
  return (
    <SectionHeader
      index={str(d, "index") || undefined}
      eyebrow={str(d, "eyebrow") ? tx(d, "eyebrow") : undefined}
      title={str(d, "title") ? tx(d, "title") : undefined}
      body={str(d, "body") ? tx(d, "body") : undefined}
      action={link && href && str(d, "linkLabel") ? <ArrowLink href={href}>{tx(d, "linkLabel")}</ArrowLink> : undefined}
    />
  );
}
const hasHeading = (d: D) => !!(str(d, "eyebrow") || str(d, "title") || str(d, "body"));

// ───────── Page top
function Hero({ d, c }: { d: D; c: Ctx }) {
  const showcase = str(d, "showcase");
  const stats = list(d, "stats");
  const img = str(d, "image") ? c.modules.media[str(d, "image")] : undefined;
  return (
    <section className="relative overflow-hidden bg-white">
      <div className={cn("container-page grid items-center gap-12 pt-14 pb-16 lg:gap-16 lg:pt-20 lg:pb-24", showcase !== "none" && "lg:grid-cols-[1.05fr_1fr]")}>
        <div>
          {str(d, "eyebrow") && (
            <p className="eyebrow flex items-center gap-2">
              <span className="inline-block size-1.5 rounded-full bg-signal" />
              {tx(d, "eyebrow")}
            </p>
          )}
          <h1 className="mt-5 text-balance text-[44px] font-semibold leading-[1.02] tracking-[-0.035em] text-ink-900 sm:text-6xl lg:text-[68px]">{tx(d, "title")}</h1>
          {str(d, "body") && <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-500">{tx(d, "body")}</p>}
          {(str(d, "primaryLabel") || str(d, "secondaryLabel")) && (
            <div className="mt-8 flex flex-wrap gap-3">
              {str(d, "primaryLabel") && (
                <Button href={str(d, "primaryHref") || "/register"} size="lg">
                  {tx(d, "primaryLabel")} <ArrowRight className="size-4" />
                </Button>
              )}
              {str(d, "secondaryLabel") && (
                <Button href={str(d, "secondaryHref") || "#"} variant="outline" size="lg">
                  {tx(d, "secondaryLabel")}
                </Button>
              )}
            </div>
          )}
          {stats.length > 0 && (
            <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-ink-200 pt-6">
              {stats.map((s, i) => (
                <div key={i}>
                  <dt className="text-2xl font-semibold tracking-tight tabular-nums">{str(s, "value")}</dt>
                  <dd className="text-sm text-ink-500">{tx(s, "label")}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        {showcase === "live" && <LiveShowcase catalog={c.catalog} />}
        {showcase === "image" && img && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img.url} alt={img.alt} width={img.width ?? undefined} height={img.height ?? undefined} className="w-full rounded-[22px] object-cover" />
        )}
      </div>
    </section>
  );
}

/** Live snapshot of the platform: newest verified founder, next summit, clubs by division, a featured venture. */
function LiveShowcase({ catalog }: { catalog: Catalog }) {
  const { founders, businesses, events, clubs, institutions } = catalog;
  const founder = [...founders].filter((f) => f.verification === "verified").sort((a, b) => (b.joined ?? "").localeCompare(a.joined ?? ""))[0] ?? founders[0];
  const fBiz = founder ? businesses.find((b) => founder.businessIds.includes(b.id)) : undefined;
  const next = events.filter((e) => daysUntil(e.date) >= 0).sort((a, b) => a.date.localeCompare(b.date));
  const summit = next.find((e) => e.type === "National Youth Startup Summit") ?? next[0];
  const perDivision = divisions.map((dv) => clubs.filter((cl) => districtById(institutions.find((i) => i.id === cl.institutionId)?.districtId ?? "")?.divisionId === dv.id).length);
  const maxClubs = Math.max(1, ...perDivision);
  const featured = businesses.find((b) => b.featured && b.id !== fBiz?.id) ?? businesses.find((b) => b.id !== fBiz?.id);
  if (!founder && !summit && !featured) return null;
  return (
    <div className="relative">
      <div className="delta-bg relative overflow-hidden rounded-[22px] bg-brand-800 p-6 sm:p-8">
        <div className="flex items-center justify-between text-white/70">
          <span className="text-xs font-medium uppercase tracking-widest">Live directory{process.env.NEXT_PUBLIC_DEMO_MODE === "true" ? " · demo" : ""}</span>
          <span className="flex items-center gap-1.5 text-xs">
            <span className="size-1.5 animate-pulse rounded-full bg-brand-300" /> {divisions.length} divisions
          </span>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-[1.15fr_1fr]">
          {founder && (
            <Link href={`/founders/${founder.slug}`} className="block rounded-2xl bg-white p-4 shadow-[var(--shadow-pop)] transition hover:-translate-y-0.5">
              <div className="flex items-center gap-3">
                <Avatar name={founder.name} size={44} />
                <div className="min-w-0">
                  <p className="flex items-center gap-1 truncate text-sm font-semibold">
                    {founder.name} {founder.verification === "verified" && <BadgeCheck className="size-4 shrink-0 fill-brand-600 text-white" />}
                  </p>
                  <p className="truncate text-xs text-ink-500">{fBiz ? `Founder, ${fBiz.name}` : founder.headline}</p>
                </div>
              </div>
              <p className="mt-3 line-clamp-2 text-[13px] leading-snug text-ink-700">{fBiz?.tagline ?? founder.headline}</p>
              {fBiz && (
                <div className="mt-3 flex gap-1.5">
                  <Badge tone="green">{fBiz.category}</Badge>
                  <Badge tone="outline">{fBiz.stage}</Badge>
                </div>
              )}
              <div className="mt-3 flex items-center justify-between border-t border-ink-100 pt-3 text-xs text-ink-500">
                <span className="flex items-center gap-1">
                  <MapPin className="size-3" /> {districtById(founder.districtId)?.name ?? ""}
                </span>
                <span className="rounded-md bg-brand-600 px-2 py-1 font-medium text-white">Connect</span>
              </div>
            </Link>
          )}
          <div className="flex flex-col gap-4">
            {summit && (
              <Link href={`/events/${summit.slug}`} className="block rounded-2xl bg-white p-4 shadow-[var(--shadow-pop)] transition hover:-translate-y-0.5">
                <p className="text-[11px] font-semibold tracking-wider text-signal">{formatDate(summit.date).toUpperCase()}</p>
                <p className="mt-1 text-sm font-semibold leading-snug">{summit.title}</p>
                {summit.capacity > 0 && (
                  <>
                    <div className="mt-3 h-1.5 rounded-full bg-ink-100">
                      <div className="h-1.5 rounded-full bg-brand-600" style={{ width: `${Math.min(100, Math.round((summit.registered / summit.capacity) * 100))}%` }} />
                    </div>
                    <p className="mt-1.5 text-[11px] text-ink-500">
                      {summit.registered.toLocaleString("en-IN")} of {summit.capacity.toLocaleString("en-IN")} registered
                    </p>
                  </>
                )}
              </Link>
            )}
            <div className="rounded-2xl bg-white/10 p-4 text-white ring-1 ring-white/15">
              <p className="text-[11px] uppercase tracking-wider text-white/60">Campus clubs by division</p>
              <div className="mt-3 flex h-14 items-end gap-1.5" aria-label={divisions.map((dv, i) => `${dv.name} ${perDivision[i]}`).join(", ")}>
                {perDivision.map((v, i) => (
                  <div key={i} className="flex-1 rounded-sm bg-brand-300/80" style={{ height: `${Math.max(6, (v / maxClubs) * 100)}%` }} />
                ))}
              </div>
            </div>
          </div>
        </div>
        {featured && (
          <Link href={`/startups/${featured.slug}`} className="mt-4 flex items-center gap-3 rounded-2xl bg-white p-3 pr-4 shadow-[var(--shadow-pop)] transition hover:-translate-y-0.5">
            <Logo name={featured.name} size={36} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{featured.name}</p>
              <p className="truncate text-xs text-ink-500">
                {featured.tagline} · {districtById(featured.districtId)?.name ?? ""}
              </p>
            </div>
            {featured.verification === "verified" ? <Badge tone="green">Verified</Badge> : <Badge tone="outline">{featured.stage}</Badge>}
          </Link>
        )}
      </div>
    </div>
  );
}

function PageHeaderSection({ d, c }: { d: D; c: Ctx }) {
  const award = (k: string) => {
    const en = fillAward(str(d, k), c.catalog);
    const bn = str(d, `${k}_bn`) ? fillAward(str(d, `${k}_bn`), c.catalog) : "";
    return bn ? <L en={en} bn={bn} /> : en;
  };
  const chips = str(d, "chips") === "story_categories" ? [...new Set(c.catalog.stories.map((s) => s.category))] : [];
  const buttons = list(d, "buttons");
  const dark = d.dark === true;
  const crumb = c.page.slug === "home" ? undefined : [{ label: <L en={fillAward(c.page.title, c.catalog)} /> }];
  return (
    <PageHero dark={dark} eyebrow={str(d, "eyebrow") ? award("eyebrow") : undefined} title={award("title")} body={str(d, "body") ? award("body") : undefined} crumbs={crumb}>
      {(buttons.length > 0 || chips.length > 0) && (
        <>
          <Buttons items={buttons} dark={dark} />
          {chips.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {chips.map((ch) => (
                <span key={ch} className="rounded-full border border-ink-200 px-3 py-1 text-sm text-ink-700">
                  {ch}
                </span>
              ))}
            </div>
          )}
        </>
      )}
    </PageHero>
  );
}

// ───────── Text & layout
function FeatureGrid({ d }: { d: D }) {
  const items = list(d, "items");
  const layout = str(d, "layout");
  const cols = { "2": "sm:grid-cols-2", "3": "sm:grid-cols-2 lg:grid-cols-3", "4": "sm:grid-cols-2 lg:grid-cols-4" }[str(d, "columns") || "3"];
  const tinted = d.tinted === true;
  const grid =
    layout === "tiles" ? (
      <div className={cn("grid overflow-hidden rounded-[var(--radius-card)] border border-ink-200 bg-ink-200", cols, hasHeading(d) && "mt-14")} style={{ gap: 1 }}>
        {items.map((a, i) => {
          const inner = (
            <>
              <div className="flex items-center justify-between">
                <span className="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                  <Icon name={str(a, "icon")} className="size-5" />
                </span>
                <span className="text-xs tabular-nums text-ink-400">{String(i + 1).padStart(2, "0")}</span>
              </div>
              <h3 className="mt-6 text-lg font-semibold tracking-tight">{tx(a, "title")}</h3>
              {str(a, "body") && <p className="mt-2 text-sm leading-relaxed text-ink-500">{tx(a, "body")}</p>}
              {str(a, "href") && (
                <span className="mt-5 inline-flex items-center gap-1 text-sm font-medium text-brand-700 opacity-0 transition group-hover:opacity-100">
                  {str(a, "linkLabel") ? tx(a, "linkLabel") : "Explore"} <ArrowRight className="size-4" />
                </span>
              )}
            </>
          );
          return str(a, "href") ? (
            <Link key={i} href={str(a, "href")} className="group bg-white p-7 transition hover:bg-brand-50/40">
              {inner}
            </Link>
          ) : (
            <div key={i} className="bg-white p-7">
              {inner}
            </div>
          );
        })}
      </div>
    ) : (
      <div className={cn("grid gap-5", cols, hasHeading(d) && "mt-10")}>
        {items.map((a, i) =>
          layout === "cards_side" ? (
            <Card key={i} className="flex gap-4 p-5">
              <Icon name={str(a, "icon")} className="size-5 shrink-0 text-brand-700" />
              <div>
                <p className="font-medium">{tx(a, "title")}</p>
                {str(a, "body") && <p className="mt-1 text-sm text-ink-500">{tx(a, "body")}</p>}
                {str(a, "href") && str(a, "linkLabel") && <ArrowLink href={str(a, "href")} className="mt-3">{tx(a, "linkLabel")}</ArrowLink>}
              </div>
            </Card>
          ) : (
            <Card key={i} className="flex flex-col p-6">
              <div className="flex items-center justify-between">
                <Icon name={str(a, "icon")} className="size-5 text-brand-700" />
                {str(a, "tag") && <Badge tone="outline">{tx(a, "tag")}</Badge>}
              </div>
              <p className="mt-4 font-semibold">{tx(a, "title")}</p>
              {str(a, "body") && <p className="mt-1.5 flex-1 text-sm leading-relaxed text-ink-500">{tx(a, "body")}</p>}
              {str(a, "href") && str(a, "linkLabel") && (
                <Button href={str(a, "href")} variant="outline" className="mt-6 self-start">
                  {tx(a, "linkLabel")}
                </Button>
              )}
            </Card>
          ),
        )}
      </div>
    );
  return (
    <Reveal as="section" className={cn(tinted ? "border-y border-ink-200 bg-ink-50 py-20 lg:py-28" : hasHeading(d) ? "py-16" : "py-10")}>
      <div className="container-page">
        {hasHeading(d) && <Heading d={d} />}
        {grid}
      </div>
    </Reveal>
  );
}

function MissionVision({ d }: { d: D }) {
  return (
    <section id="mission" className="container-page grid gap-6 py-16 md:grid-cols-2">
      <Card className="p-8">
        <Target className="size-6 text-brand-700" />
        <p className="eyebrow mt-6">{tx(d, "missionTitle")}</p>
        <p className="mt-3 text-xl leading-relaxed tracking-tight">{tx(d, "mission")}</p>
      </Card>
      <Card className="border-brand-900 bg-brand-800 p-8 text-white">
        <Eye className="size-6 text-brand-300" />
        <p className="eyebrow mt-6 !text-brand-300">{tx(d, "visionTitle")}</p>
        <p className="mt-3 text-xl leading-relaxed tracking-tight">{tx(d, "vision")}</p>
      </Card>
    </section>
  );
}

function NumberedList({ d }: { d: D }) {
  return (
    <section className="border-y border-ink-200 bg-white py-16">
      <div className="container-page grid gap-12 lg:grid-cols-[1fr_1.4fr]">
        <SectionHeader eyebrow={str(d, "eyebrow") ? tx(d, "eyebrow") : undefined} title={str(d, "title") ? tx(d, "title") : undefined} />
        <ol className="grid gap-x-8 sm:grid-cols-2">
          {list(d, "items").map((o, i) => (
            <li key={i} className="flex gap-4 border-t border-ink-200 py-4">
              <span className="text-sm tabular-nums text-ink-400">{String(i + 1).padStart(2, "0")}</span>
              <span className="text-[15px] text-ink-700">{tx(o, "text")}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Steps({ d }: { d: D }) {
  return (
    <Reveal as="section" className="py-16">
      <div className="container-page">
        {hasHeading(d) && <Heading d={d} />}
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {list(d, "items").map((s, i) => (
            <li key={i} className="flex gap-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-ink-200 text-sm font-semibold tabular-nums">{i + 1}</span>
              <div>
                <p className="font-medium">{tx(s, "title")}</p>
                {str(s, "body") && <p className="text-sm text-ink-500">{tx(s, "body")}</p>}
              </div>
            </li>
          ))}
        </ol>
        <Buttons items={list(d, "buttons")} className="mt-10" />
      </div>
    </Reveal>
  );
}

function TextBlock({ d }: { d: D }) {
  const wide = str(d, "width") === "wide";
  const body = <Md d={d} k="body" />;
  return (
    <section className={cn("container-page py-12", !wide && "max-w-3xl")}>
      {(str(d, "eyebrow") || str(d, "title")) && <SectionHeader eyebrow={str(d, "eyebrow") ? tx(d, "eyebrow") : undefined} title={str(d, "title") ? tx(d, "title") : undefined} className="mb-8" />}
      {d.card === true ? <Card className="p-8">{body}</Card> : body}
    </section>
  );
}

function Callout({ d }: { d: D }) {
  const tone = str(d, "tone");
  if (tone === "info" || tone === "warning")
    return (
      <section className="container-page max-w-4xl py-6">
        <Alert tone={tone} title={str(d, "title") ? tx(d, "title") : undefined}>
          <Md d={d} k="body" className="prose-ysb-tight" />
        </Alert>
      </section>
    );
  return (
    <section className="container-page max-w-4xl pt-12 pb-4">
      <Card className="flex gap-4 p-6">
        {str(d, "icon") === "BadgeCheck" ? <BadgeCheck className="size-8 shrink-0 fill-brand-600 text-white" /> : <Icon name={str(d, "icon") || "Info"} className="size-8 shrink-0 text-brand-700" />}
        <div>
          {str(d, "title") && <p className="mb-1 font-semibold">{tx(d, "title")}</p>}
          <Md d={d} k="body" className="prose-ysb-tight text-ink-700" />
        </div>
      </Card>
    </section>
  );
}

function TableSection({ d }: { d: D }) {
  const cols = list(d, "columns").map((c) => str(c, "label"));
  const n = Math.max(1, cols.length);
  return (
    <section className="container-page max-w-4xl py-4">
      {str(d, "title") && <h2 className="mb-4 text-xl font-semibold tracking-tight">{tx(d, "title")}</h2>}
      <Card>
        <Table head={cols}>
          {list(d, "rows").map((r, i) => (
            <tr key={i}>
              {Array.from({ length: n }, (_, j) => (
                <Td key={j} className={j === 0 ? "font-medium" : "text-ink-500"}>
                  {tx(r, `c${j + 1}`)}
                </Td>
              ))}
            </tr>
          ))}
        </Table>
      </Card>
    </section>
  );
}

function Cta({ d }: { d: D }) {
  if (str(d, "style") === "light")
    return (
      <section className="container-page pb-12">
        <div className="rounded-[var(--radius-card)] border border-ink-200 bg-white p-8 text-center">
          <p className="font-semibold">{tx(d, "title")}</p>
          {str(d, "body") && <p className="mt-1 text-sm text-ink-500">{tx(d, "body")}</p>}
          <Buttons items={list(d, "buttons")} className="mt-4 justify-center" />
        </div>
      </section>
    );
  return (
    <Reveal as="section" className="py-20 lg:py-28">
      <div className="container-page">
        <div className="relative overflow-hidden rounded-[22px] bg-navy px-8 py-16 text-center text-white sm:px-16">
          <div className="delta-bg absolute inset-0 opacity-60" />
          <div className="relative">
            <h2 className="mx-auto max-w-2xl text-balance text-3xl font-semibold tracking-[-0.025em] md:text-5xl">{tx(d, "title")}</h2>
            {str(d, "body") && <p className="mx-auto mt-4 max-w-xl text-white/65">{tx(d, "body")}</p>}
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {list(d, "buttons").map((b, i) =>
                str(b, "style") === "outline" ? (
                  <Button key={i} href={str(b, "href")} size="lg" variant="outline" className="border-white/25 bg-transparent text-white hover:bg-white/10">
                    {tx(b, "label")}
                  </Button>
                ) : (
                  <Button key={i} href={str(b, "href")} size="lg">
                    {tx(b, "label")}
                  </Button>
                ),
              )}
            </div>
          </div>
        </div>
      </div>
    </Reveal>
  );
}

function Contact({ d }: { d: D }) {
  return (
    <section className="container-page grid gap-8 py-12 lg:grid-cols-[1fr_360px]">
      {d.showForm !== false && (
        <Card className="p-6 md:p-8">
          <AppSection app="contact_form" />
        </Card>
      )}
      <div className="space-y-4">
        {list(d, "items").map((it, i) => {
          const value = str(it, "href") ? (
            <a href={str(it, "href")} className="hover:underline">
              {tx(it, "value")}
            </a>
          ) : (
            tx(it, "value")
          );
          return (
            <Card key={i} className="flex gap-4 p-5">
              <Icon name={str(it, "icon") || "Info"} className="size-5 text-brand-700" />
              <div>
                <p className="text-sm font-medium">{tx(it, "title")}</p>
                <p className="text-sm text-ink-500">{value}</p>
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
}

// ───────── Live platform content
function FoundersSection({ d, c }: { d: D; c: Ctx }) {
  const count = Number(d.count ?? 4);
  const verified = c.catalog.founders.filter((f) => f.verification === "verified");
  const pool = d.verifiedOnly !== false && verified.length >= Math.min(count, 4) ? verified : c.catalog.founders;
  const items = pool.slice(0, count);
  if (!items.length) return null;
  return (
    <Reveal as="section" className="py-20 lg:py-28">
      <div className="container-page">
        <Heading d={d} link />
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((f) => (
            <FounderCard key={f.id} f={f} />
          ))}
        </div>
      </div>
    </Reveal>
  );
}

function StartupsSection({ d, c }: { d: D; c: Ctx }) {
  const count = Number(d.count ?? 4);
  const items = (d.featuredOnly !== false ? c.catalog.businesses.filter((b) => b.featured) : c.catalog.businesses).slice(0, count);
  if (!items.length) return null;
  return (
    <Reveal as="section" className="pb-20 lg:pb-28">
      <div className="container-page">
        <Heading d={d} link />
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((b) => (
            <BusinessCard key={b.id} b={b} />
          ))}
        </div>
      </div>
    </Reveal>
  );
}

function CampusNetwork({ d, c }: { d: D; c: Ctx }) {
  const { clubs, institutions } = c.catalog;
  const divisionClubs = divisions.map((dv) => ({ ...dv, clubs: clubs.filter((cl) => districtById(institutions.find((i) => i.id === cl.institutionId)?.districtId ?? "")?.divisionId === dv.id).length }));
  const scale = Math.max(4, ...divisionClubs.map((x) => x.clubs));
  return (
    <Reveal as="section" className="border-y border-ink-200 bg-white py-20 lg:py-28">
      <div className={cn("container-page grid gap-14 lg:items-center", d.showChart !== false && "lg:grid-cols-2")}>
        <div>
          <Heading d={d} />
          <ol className="mt-10 space-y-5">
            {list(d, "steps").map((s, i) => (
              <li key={i} className="flex gap-4">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-ink-200 text-sm font-semibold tabular-nums">{i + 1}</span>
                <div>
                  <p className="font-medium">{tx(s, "title")}</p>
                  {str(s, "body") && <p className="text-sm text-ink-500">{tx(s, "body")}</p>}
                </div>
              </li>
            ))}
          </ol>
          <Buttons items={list(d, "buttons")} className="mt-10" />
        </div>
        {d.showChart !== false && (
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-ink-100 px-6 py-4">
              <p className="text-sm font-semibold">Active clubs by division</p>
              {process.env.NEXT_PUBLIC_DEMO_MODE === "true" && <Badge>Demo data</Badge>}
            </div>
            <ul className="divide-y divide-ink-100">
              {divisionClubs.map((dv) => (
                <li key={dv.id} className="flex items-center gap-4 px-6 py-3">
                  <span className="w-28 text-sm text-ink-700">
                    {dv.name} <span className="font-bn text-xs text-ink-400">{dv.nameBn}</span>
                  </span>
                  <div className="flex flex-1 gap-1">
                    {Array.from({ length: scale }, (_, i) => (
                      <span key={i} className={`h-2.5 flex-1 rounded-sm ${i < dv.clubs ? "bg-brand-600" : "bg-ink-100"}`} />
                    ))}
                  </div>
                  <span className="w-6 text-right text-sm font-medium tabular-nums">{dv.clubs}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </Reveal>
  );
}

function Programmes({ d, c }: { d: D; c: Ctx }) {
  const items = c.modules.programmes;
  if (!items.length) return null;
  if (str(d, "layout") === "full")
    return (
      <section className="container-page py-12">
        {hasHeading(d) && <Heading d={d} link />}
        <div className={cn("grid gap-5 md:grid-cols-2 lg:grid-cols-3", hasHeading(d) && "mt-10")}>
          {items.map((p) => (
            <Card key={p.id} className="flex flex-col p-6">
              <div className="flex items-center justify-between">
                <Icon name={p.icon} className="size-6 text-brand-700" />
                {p.audience && <Badge tone="outline">{p.audience}</Badge>}
              </div>
              <h2 className="mt-8 text-lg font-semibold tracking-tight">
                <L en={p.name} bn={p.name_bn} />
              </h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-500">
                <L en={p.summary} bn={p.summary_bn} />
              </p>
              {p.href && p.ctaLabel && (
                <Button href={p.href} variant="outline" className="mt-6 self-start">
                  {p.ctaLabel}
                </Button>
              )}
            </Card>
          ))}
        </div>
      </section>
    );
  return (
    <Reveal as="section" className="py-20 lg:py-28">
      <div className="container-page">
        <Heading d={d} link />
        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {items.slice(0, 4).map((p) => (
            <Card key={p.id} className="flex flex-col p-6">
              <div className="flex items-center justify-between">
                <Icon name={p.icon} className="size-5 text-brand-700" />
                {p.tag && <Badge tone="outline">{p.tag}</Badge>}
              </div>
              <h3 className="mt-8 font-semibold tracking-tight">
                <L en={p.name} bn={p.name_bn} />
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-500">
                <L en={p.summary} bn={p.summary_bn} />
              </p>
            </Card>
          ))}
        </div>
      </div>
    </Reveal>
  );
}

function EventsSection({ d, c }: { d: D; c: Ctx }) {
  const future = c.catalog.events.filter((e) => daysUntil(e.date) >= 0).sort((a, b) => a.date.localeCompare(b.date));
  const summit = d.showFlagship !== false ? (future.find((e) => e.type === "National Youth Startup Summit") ?? future[0]) : undefined;
  const upcoming = future.filter((e) => e.id !== summit?.id).slice(0, summit ? 3 : 4);
  if (!summit && !upcoming.length) return null;
  return (
    <Reveal as="section" className="pb-20 lg:pb-28">
      <div className="container-page">
        <Heading d={d} link />
        <div className={cn("mt-12 grid gap-5", summit ? "lg:grid-cols-[1.1fr_1fr]" : "sm:grid-cols-2")}>
          {summit && (
            <Link href={`/events/${summit.slug}`} className="group relative flex min-h-[380px] flex-col justify-end overflow-hidden rounded-[var(--radius-card)] bg-navy p-8 text-white">
              <Cover seed={summit.slug} dark className="absolute inset-0" />
              <div className="relative">
                <Badge tone="green" className="bg-white/10 text-white ring-white/20">
                  Flagship · {summit.mode}
                </Badge>
                <h3 className="mt-4 max-w-md text-3xl font-semibold tracking-tight">{summit.title}</h3>
                <p className="mt-3 max-w-md text-white/70">{summit.summary}</p>
                <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-white/80">
                  <span>{formatDate(summit.date)}</span>
                  <span>{placeLabel(summit.districtId)}</span>
                  <span>{summit.registered.toLocaleString("en-IN")} registered</span>
                </div>
                <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-brand-300 group-hover:text-white">
                  Register now <ArrowRight className="size-4" />
                </span>
              </div>
            </Link>
          )}
          <div className="grid gap-4">
            {upcoming.map((e) => (
              <EventCard key={e.id} e={e} horizontal />
            ))}
          </div>
        </div>
      </div>
    </Reveal>
  );
}

function Awards({ d, c }: { d: D; c: Ctx }) {
  const { awardEdition, awardCategories } = c.catalog;
  return (
    <Reveal as="section" className="delta-bg bg-brand-800 py-20 text-white lg:py-28">
      <div className={cn("container-page grid gap-14", d.showCategories !== false && "lg:grid-cols-[1fr_1.1fr]")}>
        <div>
          <p className="eyebrow flex items-center gap-3 !text-brand-300">
            {str(d, "index") && <span className="tabular-nums text-white/40">{str(d, "index")}</span>}
            {str(d, "index") && <span className="h-px w-8 bg-white/30" />}
            {tx(d, "eyebrow")}
          </p>
          <h2 className="mt-3 text-balance text-3xl font-semibold tracking-[-0.025em] md:text-[40px] md:leading-[1.1]">{tx(d, "title")}</h2>
          {str(d, "body") && <p className="mt-4 text-[17px] leading-relaxed text-white/70">{tx(d, "body")}</p>}
          <Buttons items={list(d, "buttons")} dark className="mt-8" />
          {d.showTimeline !== false && awardEdition?.timeline.length ? (
            <ol className="mt-12 space-y-0 border-l border-white/20">
              {awardEdition.timeline.map((t) => (
                <li key={t.label} className="relative pb-4 pl-6 last:pb-0">
                  <span className={`absolute top-1.5 -left-[5px] size-2.5 rounded-full ${t.done ? "bg-brand-300" : "border border-white/40 bg-brand-800"}`} />
                  <p className="text-sm">
                    <span className="font-medium">{t.label}</span> <span className="text-white/50">· {formatDate(t.date)}</span>
                  </p>
                </li>
              ))}
            </ol>
          ) : null}
        </div>
        {d.showCategories !== false && (
          <div className="grid content-start gap-2 sm:grid-cols-2">
            {awardCategories.map((cat, i) => (
              <div key={cat.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3.5">
                <span className="text-xs tabular-nums text-white/40">{String(i + 1).padStart(2, "0")}</span>
                <span className="text-sm font-medium">{cat.name}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Reveal>
  );
}

function AwardsDetails({ d, c }: { d: D; c: Ctx }) {
  const { awardCategories, awardEdition, hallOfFame, founders, businesses } = c.catalog;
  const title = (k: string, fallback: string) => fillAward(str(d, k) || fallback, c.catalog);
  return (
    <>
      {awardEdition?.timeline.length ? (
        <section className="container-page py-14">
          <div className="grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-ink-200 bg-ink-200 md:grid-cols-6">
            {awardEdition.timeline.map((t, i) => (
              <div key={t.label} className={`p-5 ${t.done ? "bg-brand-50" : "bg-white"}`}>
                <p className="text-xs tabular-nums text-ink-400">Step {i + 1}</p>
                <p className="mt-2 text-sm font-medium">{t.label}</p>
                <p className="mt-1 text-xs text-ink-500">{formatDate(t.date)}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}
      <section className="container-page pb-14">
        <SectionHeader eyebrow="Categories" title={title("categoriesTitle", "Categories")} />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {awardCategories.map((cat, i) => (
            <Card key={cat.id} className="p-5">
              <p className="text-xs tabular-nums text-ink-400">{String(i + 1).padStart(2, "0")}</p>
              <p className="mt-2 font-semibold">{cat.name}</p>
              <p className="mt-1 text-sm text-ink-500">{cat.description}</p>
            </Card>
          ))}
        </div>
      </section>
      <section id="criteria" className="border-y border-ink-200 bg-white py-14">
        <div className="container-page grid gap-10 lg:grid-cols-2">
          <div>
            <SectionHeader eyebrow="Judging" title={title("judgingTitle", "How nominations are evaluated")} />
            <Card className="mt-8">
              <CardHeader title="Scoring rubric" description="Each criterion scored 1–10 by at least two jury members" />
              <ul className="divide-y divide-ink-100">
                {(awardCategories[0]?.criteria ?? []).map((cr, i) => (
                  <li key={cr} className="flex items-center justify-between px-5 py-3 text-sm">
                    <span>{cr}</span>
                    <Badge tone="outline">{[20, 20, 20, 15, 15, 10][i] ?? 10}% weight</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
          <div className="grid content-start gap-4">
            {list(d, "principles").map((p, i) => (
              <Card key={i} className="flex gap-4 p-5">
                <Icon name={str(p, "icon") || "Info"} className="size-5 shrink-0 text-brand-700" />
                <div>
                  <p className="font-medium">{tx(p, "title")}</p>
                  <p className="mt-1 text-sm text-ink-500">{tx(p, "body")}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>
      {hallOfFame.length > 0 && (
        <section className="container-page py-14">
          <div className="flex items-end justify-between gap-4">
            <SectionHeader eyebrow="Hall of Fame" title={title("hallTitle", "Past winners")} />
            {process.env.NEXT_PUBLIC_DEMO_MODE === "true" && <Badge tone="amber">2025 pilot edition · demo</Badge>}
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {hallOfFame.map((h) => {
              const f = founders.find((x) => x.id === h.founderId);
              const b = businesses.find((x) => x.id === h.businessId);
              if (!f || !b) return null;
              return (
                <Card key={h.category} className="p-6">
                  <Trophy className="size-5 text-signal" />
                  <p className="eyebrow mt-4">
                    {h.year} · {h.category}
                  </p>
                  <Link href={`/startups/${b.slug}`} className="mt-2 block text-lg font-semibold hover:text-brand-800">
                    {b.name}
                  </Link>
                  <div className="mt-4 flex items-center gap-2 text-sm text-ink-500">
                    <Avatar name={f.name} size={28} /> {f.name}
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}

function OpportunitiesSection({ d, c }: { d: D; c: Ctx }) {
  const items = c.catalog.opportunities.filter((o) => o.status !== "Closed").slice(0, Number(d.count ?? 4));
  if (!items.length) return null;
  return (
    <Reveal as="section" className="py-20 lg:py-28">
      <div className="container-page">
        <Heading d={d} link />
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((o) => (
            <OpportunityCard key={o.id} o={o} />
          ))}
        </div>
      </div>
    </Reveal>
  );
}

function StoriesSection({ d, c }: { d: D; c: Ctx }) {
  const { stories } = c.catalog;
  if (!stories.length) return null;
  return (
    <Reveal as="section" className="border-t border-ink-200 bg-white py-20 lg:py-28">
      <div className="container-page">
        <Heading d={d} link />
        <div className="mt-12 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
          <StoryCard s={stories[0]} large />
          <div className="grid gap-10">
            {stories.slice(1, 3).map((s) => (
              <StoryCard key={s.id} s={s} />
            ))}
          </div>
        </div>
      </div>
    </Reveal>
  );
}

function NewsSection({ d, c }: { d: D; c: Ctx }) {
  const items = c.catalog.news.slice(0, Number(d.count ?? 3));
  if (!items.length) return null;
  return (
    <Reveal as="section" className="py-16">
      <div className="container-page">
        <Heading d={d} link />
        <ul className="mt-10 divide-y divide-ink-200 border-y border-ink-200">
          {items.map((n) => (
            <li key={n.id} className="grid gap-2 py-6 md:grid-cols-[140px_1fr]">
              <p className="text-sm tabular-nums text-ink-500">{formatDate(n.date)}</p>
              <div>
                <Badge tone="outline">{n.category}</Badge>
                <Link href={`/news/${n.slug}`} className="mt-2 block text-lg font-semibold tracking-tight hover:text-brand-800">
                  {n.title}
                </Link>
                <p className="mt-1 text-ink-500">{n.excerpt}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Reveal>
  );
}

function Impact({ d, c }: { d: D; c: Ctx }) {
  if (!c.catalog.impact.length) return null;
  return (
    <Reveal as="section" className="border-y border-ink-200 bg-ink-50 py-16">
      <div className="container-page">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="eyebrow">{tx(d, "eyebrow")}</p>
          {process.env.NEXT_PUBLIC_DEMO_MODE === "true" ? <Badge tone="amber">Includes fictional demo records</Badge> : <Badge tone="green">Live counts from member records</Badge>}
        </div>
        <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-ink-200 bg-ink-200 lg:grid-cols-4">
          {c.catalog.impact.map((m) => (
            <div key={m.label} className="bg-white p-6">
              <dd className="text-4xl font-semibold tracking-tight tabular-nums">
                <CountUp value={m.value} />
              </dd>
              <dt className="mt-1 text-sm text-ink-500">{m.label}</dt>
            </div>
          ))}
        </dl>
      </div>
    </Reveal>
  );
}

function RegionalNetwork({ d }: { d: D }) {
  return (
    <section className="bg-ink-50 pb-16">
      <div className="container-page">
        <p className="mb-4 flex items-center gap-2 font-semibold">
          <Network className="size-5 text-ink-400" /> {tx(d, "title")}
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {divisions.map((dv) => (
            <Card key={dv.id} className="p-4">
              <p className="font-medium">
                {dv.name} <span className="font-bn text-sm text-ink-400">{dv.nameBn}</span>
              </p>
              <p className="mt-1 text-xs text-ink-500">Divisional coordinator · appointment pending</p>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

function VerificationLegend() {
  const meaning: Record<string, string> = {
    not_submitted: "No documents submitted yet.",
    pending: "Submitted and waiting in the review queue.",
    under_review: "An administrator is reviewing.",
    verified: "Approved by an authorised administrator.",
    rejected: "Not approved; the member can resubmit.",
    more_info: "The reviewer needs additional documents.",
  };
  return (
    <section className="container-page max-w-4xl pb-12 pt-4">
      <Card>
        <Table head={["Status", "Meaning"]}>
          {(Object.keys(verificationLabels) as (keyof typeof verificationLabels)[]).map((k) => (
            <tr key={k}>
              <Td>
                <VerificationBadge status={k} />
              </Td>
              <Td className="text-ink-500">{meaning[k]}</Td>
            </tr>
          ))}
        </Table>
      </Card>
    </section>
  );
}

// ───────── Modules
function Team({ d, c }: { d: D; c: Ctx }) {
  const groups: [string, string, React.ElementType][] = [
    ["leadership", "National leadership", Landmark],
    ["team", "Our team", Users],
    ["advisory", "Advisory council", Scale],
  ];
  const people = c.modules.team;
  return (
    <section className="border-t border-ink-200 bg-ink-50 py-16">
      <div className="container-page space-y-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionHeader eyebrow={str(d, "eyebrow") ? tx(d, "eyebrow") : undefined} title={str(d, "title") ? tx(d, "title") : undefined} body={str(d, "body") ? tx(d, "body") : undefined} />
          {!people.length && str(d, "emptyText") && <Badge tone="amber">{tx(d, "emptyText")}</Badge>}
        </div>
        {people.length > 0 &&
          groups.map(([key, label, I]) => {
            const g = people.filter((p) => p.group === key);
            if (!g.length) return null;
            return (
              <div key={key}>
                <p className="mb-4 flex items-center gap-2 font-semibold">
                  <I className="size-5 text-ink-400" /> {label}
                </p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {g.map((p) => (
                    <Card key={p.id} className="flex items-center gap-3 p-4">
                      {p.photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.photo} alt="" className="size-11 rounded-full object-cover" />
                      ) : (
                        <span className="flex size-11 items-center justify-center rounded-full bg-ink-100">
                          <UserRound className="size-5 text-ink-400" />
                        </span>
                      )}
                      <div>
                        <p className="text-sm font-medium">{p.name}</p>
                        <p className="text-xs text-ink-500">
                          <L en={p.role} bn={p.role_bn} />
                        </p>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            );
          })}
      </div>
    </section>
  );
}

function Partners({ d, c }: { d: D; c: Ctx }) {
  const items = c.modules.partners;
  return (
    <section className="bg-ink-50 pb-16">
      <div className="container-page">
        {hasHeading(d) ? <Heading d={d} /> : null}
        {items.length ? (
          <div className={cn("grid grid-cols-2 gap-3 md:grid-cols-5", hasHeading(d) && "mt-8")}>
            {items.map((p) => {
              const inner = p.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.logo} alt={p.name} className="max-h-12 max-w-[80%] object-contain" />
              ) : (
                <span className="text-sm font-medium text-ink-700">{p.name}</span>
              );
              return p.website ? (
                <a key={p.id} href={p.website} target="_blank" rel="noopener noreferrer" className="flex h-20 items-center justify-center rounded-xl border border-ink-200 bg-white transition hover:border-ink-300" title={p.name}>
                  {inner}
                </a>
              ) : (
                <div key={p.id} className="flex h-20 items-center justify-center rounded-xl border border-ink-200 bg-white" title={p.name}>
                  {inner}
                </div>
              );
            })}
          </div>
        ) : str(d, "emptyText") ? (
          <p className="mt-4 text-sm text-ink-500">{tx(d, "emptyText")}</p>
        ) : null}
      </div>
    </section>
  );
}

function Testimonials({ d, c }: { d: D; c: Ctx }) {
  const items = c.modules.testimonials;
  if (!items.length) return null;
  return (
    <Reveal as="section" className="py-16">
      <div className="container-page">
        {hasHeading(d) && <Heading d={d} />}
        <div className={cn("grid gap-5 md:grid-cols-2 lg:grid-cols-3", hasHeading(d) && "mt-10")}>
          {items.map((t) => (
            <Card key={t.id} className="flex flex-col p-6">
              <Quote className="size-5 text-brand-600" />
              <blockquote className="mt-4 flex-1 text-[15px] leading-relaxed text-ink-700">
                <L en={t.quote} bn={t.quote_bn} />
              </blockquote>
              <div className="mt-6 flex items-center gap-3">
                {t.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.photo} alt="" className="size-10 rounded-full object-cover" />
                ) : (
                  <Avatar name={t.name} size={40} />
                )}
                <div>
                  <p className="text-sm font-medium">{t.name}</p>
                  <p className="text-xs text-ink-500">{[t.role, t.organisation].filter(Boolean).join(", ")}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </Reveal>
  );
}

function Faq({ d, c }: { d: D; c: Ctx }) {
  const inline = list(d, "items").map((q, i) => ({ id: String(i), question: str(q, "q"), question_bn: str(q, "q_bn"), answer: str(q, "a"), answer_bn: str(q, "a_bn") }));
  const cat = str(d, "category");
  const items = str(d, "source") === "module" ? c.modules.faqs.filter((f) => !cat || f.category === cat) : inline;
  if (!items.length) return null;
  const ld = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })) };
  return (
    <section className="container-page max-w-3xl py-12">
      {hasHeading(d) && <Heading d={d} />}
      <div className={cn("divide-y divide-ink-200 border-y border-ink-200", hasHeading(d) && "mt-8")}>
        {items.map((f) => (
          <details key={f.id} className="group py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
              <L en={f.question} bn={f.question_bn} />
              <ChevronDown className="size-4 shrink-0 text-ink-400 transition group-open:rotate-180" />
            </summary>
            <LHtml en={renderMarkdown(f.answer)} bn={f.answer_bn ? renderMarkdown(f.answer_bn) : undefined} className="prose-ysb mt-3 text-ink-700" />
          </details>
        ))}
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
    </section>
  );
}

// ───────── Media
function ImageSection({ d, c }: { d: D; c: Ctx }) {
  const m = c.modules.media[str(d, "media")];
  if (!m) return null;
  return (
    <figure className={cn("container-page py-10", str(d, "width") === "narrow" && "max-w-3xl")}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={m.url} alt={m.alt} width={m.width ?? undefined} height={m.height ?? undefined} loading="lazy" className="w-full rounded-[var(--radius-card)] border border-ink-200 object-cover" />
      {str(d, "caption") && <figcaption className="mt-3 text-sm text-ink-500">{tx(d, "caption")}</figcaption>}
    </figure>
  );
}

/** Privacy-enhanced embeds only: youtube-nocookie.com and player.vimeo.com with dnt=1. */
export function embedUrl(url: string) {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]{6,20})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}?dnt=1`;
  return null;
}

function Video({ d }: { d: D }) {
  const src = embedUrl(str(d, "url"));
  if (!src) return null;
  return (
    <figure className="container-page max-w-4xl py-10">
      <div className="aspect-video overflow-hidden rounded-[var(--radius-card)] border border-ink-200 bg-ink-900">
        <iframe src={src} title={str(d, "title")} loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" className="size-full" />
      </div>
      {str(d, "caption") && <figcaption className="mt-3 text-sm text-ink-500">{tx(d, "caption")}</figcaption>}
    </figure>
  );
}

function DocumentSection({ d, c }: { d: D; c: Ctx }) {
  const m = c.modules.media[str(d, "media")];
  if (!m) return null;
  return (
    <section className="container-page max-w-3xl py-6">
      <Card className="flex items-center gap-4 p-5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
          <Download className="size-5" />
        </span>
        <div className="flex-1">
          <a href={m.url} className="font-medium text-brand-700 hover:underline">
            {tx(d, "label")}
          </a>
          {str(d, "description") && <p className="text-sm text-ink-500">{tx(d, "description")}</p>}
        </div>
        <span className="text-xs text-ink-400">PDF</span>
      </Card>
    </section>
  );
}

function Gallery({ d, c }: { d: D; c: Ctx }) {
  const items = (c.modules.gallery[str(d, "category")] ?? []).slice(0, Number(d.count ?? 9));
  if (!items.length) return null;
  return (
    <Reveal as="section" className="py-16">
      <div className="container-page">
        {hasHeading(d) && <Heading d={d} />}
        <div className={cn("stagger grid grid-cols-2 gap-3 md:grid-cols-3", hasHeading(d) && "mt-10")}>
          {items.map((m) => (
            <figure key={m.id} className="overflow-hidden rounded-xl border border-ink-200 bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.url} alt={m.alt} loading="lazy" className="aspect-[4/3] w-full object-cover transition duration-300 hover:scale-[1.02]" />
              {m.caption && <figcaption className="px-3 py-2 text-xs text-ink-500">{m.caption}</figcaption>}
            </figure>
          ))}
        </div>
      </div>
    </Reveal>
  );
}

function AppWrap({ d, c }: { d: D; c: Ctx }) {
  const app = str(d, "app");
  return (
    <section className={cn("container-page", app === "stories" || app === "news" ? "py-12" : "py-10")}>
      {str(d, "note") && (
        <Alert tone="info" className="mb-6">
          <Md d={d} k="note" className="prose-ysb-tight" />
        </Alert>
      )}
      <AppSection app={app} catalog={c.catalog} />
    </section>
  );
}

const RENDER: Record<string, (p: { d: D; c: Ctx }) => ReactNode> = {
  hero: Hero,
  page_header: PageHeaderSection,
  feature_grid: FeatureGrid,
  mission_vision: MissionVision,
  numbered_list: NumberedList,
  steps: Steps,
  text: TextBlock,
  callout: Callout,
  table: TableSection,
  cta: Cta,
  contact: Contact,
  founders: FoundersSection,
  startups: StartupsSection,
  campus_network: CampusNetwork,
  programmes: Programmes,
  events: EventsSection,
  awards: Awards,
  awards_details: AwardsDetails,
  opportunities: OpportunitiesSection,
  stories: StoriesSection,
  news: NewsSection,
  impact: Impact,
  regional_network: RegionalNetwork,
  verification_legend: VerificationLegend,
  team: Team,
  partners: Partners,
  testimonials: Testimonials,
  faq: Faq,
  image: ImageSection,
  video: Video,
  document: DocumentSection,
  gallery: Gallery,
  app: AppWrap,
};

/** Render a page's sections in order. Unknown or hidden sections are skipped. */
export function Sections({ page, modules, catalog }: { page: PublicPage; modules: PageModules; catalog: Catalog }) {
  return (
    <>
      {page.sections
        .filter((s: Section) => !s.hidden)
        .map((s: Section, i) => {
          const R = RENDER[s.type];
          return R ? <R key={s.id} d={s.data} c={{ page, modules, catalog, first: i === 0 }} /> : null;
        })}
    </>
  );
}
