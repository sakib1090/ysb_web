"use client";
import { useMemo, useState, type ReactNode } from "react";
import { Search, SlidersHorizontal, SearchX, X } from "lucide-react";
import {
  categories, divisions, districtsOf, districtById, stageLabels, daysUntil, placeLabel,
  type Stage,
} from "@ysb/shared";
import { allBusinesses, useCatalog, useDemo } from "@/lib/store";
import { Badge, Button, Card, EmptyState, Input, Pagination, Segmented, Select } from "../ui/primitives";
import { BusinessCard, EventCard, FounderCard, MentorCard, OpportunityCard, VerificationBadge } from "../ui/domain";
import Link from "next/link";
import { cn } from "@/lib/cn";

const PER_PAGE = 8;

function useFilters<T extends Record<string, string>>(init: T) {
  const [f, setF] = useState<T>(init);
  const [page, setPage] = useState(1);
  const set = (k: keyof T, v: string) => {
    setF((p) => ({ ...p, [k]: v, ...(k === "division" ? { district: "" } : {}) }));
    setPage(1);
  };
  const reset = () => {
    setF(init);
    setPage(1);
  };
  const active = Object.entries(f).filter(([k, v]) => v && k !== "sort" && init[k] !== v).length;
  return { f, set, reset, page, setPage, active };
}

function Toolbar({ q, onQ, placeholder, count, active, onReset, children, sort, view }: { q: string; onQ: (v: string) => void; placeholder: string; count: number; active: number; onReset: () => void; children: ReactNode; sort?: ReactNode; view?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
          <Input value={q} onChange={(e) => onQ(e.target.value)} placeholder={placeholder} className="h-11 pl-9" aria-label="Search" />
        </div>
        <Button variant="outline" className="h-11 lg:hidden" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <SlidersHorizontal className="size-4" /> Filters {active > 0 && <Badge tone="green">{active}</Badge>}
        </Button>
      </div>
      <div className={cn("grid gap-3 sm:grid-cols-2 lg:grid-cols-5", !open && "hidden lg:grid")}>{children}</div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-200 pb-4">
        <p className="text-sm text-ink-500" aria-live="polite">
          <span className="font-medium text-ink-900">{count}</span> results
          {active > 0 && (
            <button onClick={onReset} className="ml-3 inline-flex items-center gap-1 text-brand-700 hover:underline">
              <X className="size-3.5" /> Clear filters
            </button>
          )}
        </p>
        <div className="flex items-center gap-2">
          {sort}
          {view}
        </div>
      </div>
    </div>
  );
}

function LocationFilters({ division, district, set }: { division: string; district: string; set: (k: "division" | "district", v: string) => void }) {
  return (
    <>
      <Select value={division} onChange={(e) => set("division", e.target.value)} aria-label="Division">
        <option value="">All divisions</option>
        {divisions.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
      </Select>
      <Select value={district} onChange={(e) => set("district", e.target.value)} aria-label="District" disabled={!division}>
        <option value="">{division ? "All districts" : "Select a division first"}</option>
        {division &&
          districtsOf(division).map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
      </Select>
    </>
  );
}

const inLoc = (districtId: string, division: string, district: string) => (!district || districtId === district) && (!division || districtById(districtId)?.divisionId === division);

function NoResults({ onReset }: { onReset: () => void }) {
  return <EmptyState icon={SearchX} title="No matches" body="Try removing a filter or searching for a district, sector or name." action={<Button variant="outline" onClick={onReset}>Clear all filters</Button>} />;
}

// ───────── Founders
export function FounderDirectory() {
  const { founders, businesses: seedBiz, institutions } = useCatalog();
  const { f, set, reset, page, setPage, active } = useFilters({ q: "", division: "", district: "", category: "", stage: "", institution: "", type: "", verified: "", sort: "newest" });
  const list = useMemo(() => {
    const s = f.q.toLowerCase();
    const r = founders.filter((x) => {
      const biz = x.businessIds.map((id) => seedBiz.find((b) => b.id === id)).filter((b): b is NonNullable<typeof b> => !!b);
      return (
        (!s || x.name.toLowerCase().includes(s) || biz.some((b) => b.name.toLowerCase().includes(s)) || x.skills.join(" ").toLowerCase().includes(s)) &&
        inLoc(x.districtId, f.division, f.district) &&
        (!f.category || biz.some((b) => b.category === f.category)) &&
        (!f.stage || biz.some((b) => b.stage === f.stage)) &&
        (!f.institution || x.institution === f.institution) &&
        (!f.type || x.founderType === f.type) &&
        (!f.verified || x.verification === "verified")
      );
    });
    return r.sort((a, b) => (f.sort === "az" ? a.name.localeCompare(b.name) : b.joined.localeCompare(a.joined)));
  }, [f, founders, seedBiz]);
  const shown = list.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  return (
    <>
      <Toolbar
        q={f.q}
        onQ={(v) => set("q", v)}
        placeholder="Search by founder, business or skill"
        count={list.length}
        active={active}
        onReset={reset}
        sort={
          <Select value={f.sort} onChange={(e) => set("sort", e.target.value)} aria-label="Sort" className="h-9 w-40">
            <option value="newest">Newest first</option>
            <option value="az">Name A–Z</option>
          </Select>
        }
      >
        <LocationFilters division={f.division} district={f.district} set={set} />
        <Select value={f.category} onChange={(e) => set("category", e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </Select>
        <Select value={f.stage} onChange={(e) => set("stage", e.target.value)} aria-label="Stage">
          <option value="">All stages</option>
          {Object.entries(stageLabels).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <Select value={f.type} onChange={(e) => set("type", e.target.value)} aria-label="Founder type">
          <option value="">All founder types</option>
          {["Student founder", "Solo founder", "Co-founder", "Women founder", "Rural entrepreneur", "Social entrepreneur"].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </Select>
        <Select value={f.institution} onChange={(e) => set("institution", e.target.value)} aria-label="Institution" className="lg:col-span-2">
          <option value="">All institutions</option>
          {institutions.map((i) => (
            <option key={i.id}>{i.name}</option>
          ))}
        </Select>
        <label className="flex h-10 items-center gap-2 rounded-[10px] border border-ink-200 bg-white px-3 text-sm text-ink-700">
          <input type="checkbox" className="accent-brand-600" checked={!!f.verified} onChange={(e) => set("verified", e.target.checked ? "1" : "")} /> Verified only
        </label>
      </Toolbar>
      <div className="mt-6">
        {shown.length ? (
          <div className="stagger grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {shown.map((x) => (
              <FounderCard key={x.id} f={x} />
            ))}
          </div>
        ) : (
          <NoResults onReset={reset} />
        )}
        <Pagination page={page} pages={Math.ceil(list.length / PER_PAGE)} onChange={setPage} />
      </div>
    </>
  );
}

// ───────── Startups
export function StartupDirectory() {
  const all = useDemo(allBusinesses);
  const [view, setView] = useState<"grid" | "list">("grid");
  const { f, set, reset, page, setPage, active } = useFilters({ q: "", division: "", district: "", category: "", stage: "", model: "", verified: "", sort: "featured" });
  const list = useMemo(() => {
    const s = f.q.toLowerCase();
    return all
      .filter(
        (b) =>
          (!s || [b.name, b.tagline, b.description, b.industry].join(" ").toLowerCase().includes(s)) &&
          inLoc(b.districtId, f.division, f.district) &&
          (!f.category || b.category === f.category) &&
          (!f.stage || b.stage === f.stage) &&
          (!f.model || b.model === f.model) &&
          (!f.verified || b.verification === "verified"),
      )
      .sort((a, b) => (f.sort === "az" ? a.name.localeCompare(b.name) : f.sort === "newest" ? b.createdAt.localeCompare(a.createdAt) : Number(!!b.featured) - Number(!!a.featured)));
  }, [f, all]);
  const shown = list.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const href = (b: (typeof all)[number]) => `/startups/${b.slug}`;
  return (
    <>
      <Toolbar
        q={f.q}
        onQ={(v) => set("q", v)}
        placeholder="Search startups, products or industries"
        count={list.length}
        active={active}
        onReset={reset}
        sort={
          <Select value={f.sort} onChange={(e) => set("sort", e.target.value)} aria-label="Sort" className="h-9 w-40">
            <option value="featured">Featured first</option>
            <option value="newest">Recently added</option>
            <option value="az">Name A–Z</option>
          </Select>
        }
        view={
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: "grid", label: "Grid" },
              { value: "list", label: "List" },
            ]}
          />
        }
      >
        <LocationFilters division={f.division} district={f.district} set={set} />
        <Select value={f.category} onChange={(e) => set("category", e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </Select>
        <Select value={f.stage} onChange={(e) => set("stage", e.target.value)} aria-label="Stage">
          <option value="">All stages</option>
          {Object.entries(stageLabels).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <label className="flex h-10 items-center gap-2 rounded-[10px] border border-ink-200 bg-white px-3 text-sm text-ink-700">
          <input type="checkbox" className="accent-brand-600" checked={!!f.verified} onChange={(e) => set("verified", e.target.checked ? "1" : "")} /> Verified only
        </label>
      </Toolbar>
      <div className="mt-6">
        {!shown.length ? (
          <NoResults onReset={reset} />
        ) : view === "grid" ? (
          <div className="stagger grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {shown.map((b) => (
              <BusinessCard key={b.id} b={b} href={href(b)} />
            ))}
          </div>
        ) : (
          <Card className="divide-y divide-ink-100">
            {shown.map((b) => (
              <Link key={b.id} href={href(b)} className="flex items-center gap-4 px-5 py-4 hover:bg-ink-50">
                <span className="flex size-10 items-center justify-center rounded-xl bg-brand-700 font-semibold text-white">{b.name[0]}</span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 font-medium">
                    {b.name} <VerificationBadge status={b.verification} compact />
                  </p>
                  <p className="truncate text-sm text-ink-500">{b.tagline}</p>
                </div>
                <span className="hidden text-sm text-ink-500 md:block">{b.category}</span>
                <span className="hidden w-40 text-sm text-ink-500 lg:block">{placeLabel(b.districtId)}</span>
                <Badge tone="outline">{stageLabels[b.stage as Stage]}</Badge>
              </Link>
            ))}
          </Card>
        )}
        <Pagination page={page} pages={Math.ceil(list.length / PER_PAGE)} onChange={setPage} />
      </div>
    </>
  );
}

// ───────── Mentors
export function MentorDirectory() {
  const { mentors } = useCatalog();
  const { f, set, reset, active } = useFilters({ q: "", expertise: "", availability: "", stage: "", division: "", district: "" });
  const allExpertise = [...new Set(mentors.flatMap((m) => m.expertise))].sort();
  const list = mentors.filter(
    (m) =>
      (!f.q || [m.name, m.title, m.org, ...m.expertise, ...m.topics].join(" ").toLowerCase().includes(f.q.toLowerCase())) &&
      (!f.expertise || m.expertise.includes(f.expertise)) &&
      (!f.availability || m.availability === f.availability) &&
      (!f.stage || m.preferredStages.includes(f.stage as Stage)) &&
      inLoc(m.districtId, f.division, f.district),
  );
  return (
    <>
      <Toolbar q={f.q} onQ={(v) => set("q", v)} placeholder="Search by name, topic or expertise" count={list.length} active={active} onReset={reset}>
        <Select value={f.expertise} onChange={(e) => set("expertise", e.target.value)} aria-label="Expertise">
          <option value="">All expertise</option>
          {allExpertise.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </Select>
        <Select value={f.availability} onChange={(e) => set("availability", e.target.value)} aria-label="Availability">
          <option value="">Any availability</option>
          <option value="open">Accepting requests</option>
          <option value="limited">Limited</option>
          <option value="paused">Paused</option>
        </Select>
        <Select value={f.stage} onChange={(e) => set("stage", e.target.value)} aria-label="Preferred stage">
          <option value="">Any mentee stage</option>
          {Object.entries(stageLabels).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <LocationFilters division={f.division} district={f.district} set={set} />
      </Toolbar>
      <div className="mt-6">
        {list.length ? (
          <div className="stagger grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((m) => (
              <MentorCard key={m.id} m={m} />
            ))}
          </div>
        ) : (
          <NoResults onReset={reset} />
        )}
      </div>
    </>
  );
}

// ───────── Campus
export function CampusDirectory() {
  const { institutions, clubs } = useCatalog();
  const { f, set, reset, active } = useFilters({ q: "", type: "", status: "", division: "", district: "" });
  const list = institutions.filter(
    (i) => (!f.q || i.name.toLowerCase().includes(f.q.toLowerCase())) && (!f.type || i.type === f.type) && (!f.status || i.clubStatus === f.status) && inLoc(i.districtId, f.division, f.district),
  );
  return (
    <>
      <Toolbar q={f.q} onQ={(v) => set("q", v)} placeholder="Search schools, colleges and universities" count={list.length} active={active} onReset={reset}>
        <Select value={f.type} onChange={(e) => set("type", e.target.value)} aria-label="Institution type">
          <option value="">All institution types</option>
          {["University", "College", "Polytechnic", "School"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </Select>
        <Select value={f.status} onChange={(e) => set("status", e.target.value)} aria-label="Club status">
          <option value="">Any club status</option>
          <option value="active">Active club</option>
          <option value="pending">Application pending</option>
          <option value="none">No club yet</option>
        </Select>
        <LocationFilters division={f.division} district={f.district} set={set} />
      </Toolbar>
      <div className="mt-6">
        {list.length ? (
          <Card className="divide-y divide-ink-100 overflow-hidden">
            {list.map((i) => {
              const club = clubs.find((c) => c.institutionId === i.id);
              return (
                <Link key={i.id} href={`/campus/${i.slug}`} className="grid grid-cols-[auto_1fr] items-center gap-4 px-5 py-4 hover:bg-ink-50 md:grid-cols-[auto_1.6fr_1fr_1fr_auto]">
                  <span className="flex size-11 items-center justify-center rounded-xl border border-ink-200 bg-ink-50 text-sm font-semibold text-ink-700">{i.name.split(" ").filter((w) => /^[A-Z]/.test(w)).slice(0, 2).map((w) => w[0]).join("")}</span>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{i.name}</p>
                    <p className="text-sm text-ink-500">
                      {i.type} · {placeLabel(i.districtId)}
                    </p>
                  </div>
                  <p className="hidden truncate text-sm text-ink-700 md:block">{club?.name ?? "—"}</p>
                  <p className="hidden text-sm text-ink-500 md:block">{club ? `${club.members} members` : ""}</p>
                  <div className="col-start-2 md:col-start-auto">
                    {i.clubStatus === "active" ? <Badge tone="green">Active club</Badge> : i.clubStatus === "pending" ? <Badge tone="amber">Under review</Badge> : <Badge>No club yet</Badge>}
                  </div>
                </Link>
              );
            })}
          </Card>
        ) : (
          <NoResults onReset={reset} />
        )}
      </div>
    </>
  );
}

// ───────── Events
export function EventsBrowser() {
  const { events } = useCatalog();
  const [when, setWhen] = useState<"upcoming" | "past">("upcoming");
  const { f, set, reset, active } = useFilters({ q: "", type: "", mode: "", division: "", district: "" });
  const types = [...new Set(events.map((e) => e.type))];
  const list = events
    .filter((e) => (when === "upcoming" ? daysUntil(e.date) >= 0 : daysUntil(e.date) < 0))
    .filter((e) => (!f.q || e.title.toLowerCase().includes(f.q.toLowerCase())) && (!f.type || e.type === f.type) && (!f.mode || e.mode === f.mode) && inLoc(e.districtId, f.division, f.district))
    .sort((a, b) => (when === "upcoming" ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)));
  return (
    <>
      <Toolbar
        q={f.q}
        onQ={(v) => set("q", v)}
        placeholder="Search events"
        count={list.length}
        active={active}
        onReset={reset}
        view={
          <Segmented
            value={when}
            onChange={setWhen}
            options={[
              { value: "upcoming", label: "Upcoming" },
              { value: "past", label: "Past" },
            ]}
          />
        }
      >
        <Select value={f.type} onChange={(e) => set("type", e.target.value)} aria-label="Event type">
          <option value="">All event types</option>
          {types.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </Select>
        <Select value={f.mode} onChange={(e) => set("mode", e.target.value)} aria-label="Format">
          <option value="">Any format</option>
          <option>In person</option>
          <option>Online</option>
          <option>Hybrid</option>
        </Select>
        <LocationFilters division={f.division} district={f.district} set={set} />
      </Toolbar>
      <div className="mt-6">
        {list.length ? (
          <div className="stagger grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {list.map((e) => (
              <EventCard key={e.id} e={e} />
            ))}
          </div>
        ) : (
          <NoResults onReset={reset} />
        )}
      </div>
    </>
  );
}

// ───────── Opportunities
export function OpportunityBrowser() {
  const { opportunities } = useCatalog();
  const saved = useDemo((s) => s.savedOpps);
  const { f, set, reset, active } = useFilters({ q: "", type: "", status: "", saved: "" });
  const types = [...new Set(opportunities.map((o) => o.type))];
  const list = opportunities
    .filter((o) => (!f.q || [o.title, o.org, o.description].join(" ").toLowerCase().includes(f.q.toLowerCase())) && (!f.type || o.type === f.type) && (!f.status || o.status === f.status) && (!f.saved || saved.includes(o.slug)))
    .sort((a, b) => Number(a.status === "Closed") - Number(b.status === "Closed") || a.deadline.localeCompare(b.deadline));
  return (
    <>
      <Toolbar q={f.q} onQ={(v) => set("q", v)} placeholder="Search grants, accelerators, jobs…" count={list.length} active={active} onReset={reset}>
        <Select value={f.type} onChange={(e) => set("type", e.target.value)} aria-label="Type">
          <option value="">All types</option>
          {types.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </Select>
        <Select value={f.status} onChange={(e) => set("status", e.target.value)} aria-label="Status">
          <option value="">Any status</option>
          <option>Open</option>
          <option>Closing soon</option>
          <option>Closed</option>
        </Select>
        <label className="flex h-10 items-center gap-2 rounded-[10px] border border-ink-200 bg-white px-3 text-sm text-ink-700">
          <input type="checkbox" className="accent-brand-600" checked={!!f.saved} onChange={(e) => set("saved", e.target.checked ? "1" : "")} /> Saved only ({saved.length})
        </label>
      </Toolbar>
      <div className="mt-6">
        {list.length ? (
          <div className="stagger grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {list.map((o) => (
              <OpportunityCard key={o.id} o={o} />
            ))}
          </div>
        ) : (
          <NoResults onReset={reset} />
        )}
      </div>
    </>
  );
}

// ───────── Learning
export function LearningBrowser() {
  const { learning } = useCatalog();
  const done = useDemo((s) => s.completedLessons);
  const { f, set, reset, active } = useFilters({ q: "", topic: "", format: "", level: "" });
  const topics = [...new Set(learning.map((l) => l.topic))];
  const list = learning.filter((l) => (!f.q || [l.title, l.summary, l.topic].join(" ").toLowerCase().includes(f.q.toLowerCase())) && (!f.topic || l.topic === f.topic) && (!f.format || l.format === f.format) && (!f.level || l.level === f.level));
  return (
    <>
      <Toolbar q={f.q} onQ={(v) => set("q", v)} placeholder="Search guides, courses and templates" count={list.length} active={active} onReset={reset}>
        <Select value={f.topic} onChange={(e) => set("topic", e.target.value)} aria-label="Topic">
          <option value="">All topics</option>
          {topics.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </Select>
        <Select value={f.format} onChange={(e) => set("format", e.target.value)} aria-label="Format">
          <option value="">All formats</option>
          {["Article", "Guide", "Video", "Workshop", "Template", "Course"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </Select>
        <Select value={f.level} onChange={(e) => set("level", e.target.value)} aria-label="Level">
          <option value="">All levels</option>
          {["Beginner", "Intermediate", "Advanced"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </Select>
      </Toolbar>
      <div className="mt-6">
        {list.length ? (
          <div className="stagger grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((l) => {
              const progress = l.lessons ? done.filter((d) => d.startsWith(l.slug + ":")).length : 0;
              return (
                <Card key={l.id} interactive className="group relative flex flex-col p-6">
                  <div className="flex items-center justify-between">
                    <Badge tone="green">{l.format}</Badge>
                    <span className="text-xs text-ink-500">{l.minutes < 60 ? `${l.minutes} min` : `${Math.round(l.minutes / 60)} hr`}</span>
                  </div>
                  <Link href={`/learn/${l.slug}`} className="mt-5 font-semibold leading-snug tracking-tight after:absolute after:inset-0 group-hover:text-brand-800">
                    {l.title}
                  </Link>
                  <p className="mt-2 text-sm text-ink-500">{l.summary}</p>
                  <div className="mt-auto flex items-center justify-between pt-5 text-xs text-ink-500">
                    <span>
                      {l.topic} · {l.level}
                    </span>
                    {l.lessons ? <span className="font-medium text-brand-700">{progress}/{l.lessons} lessons</span> : null}
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <NoResults onReset={reset} />
        )}
      </div>
    </>
  );
}

