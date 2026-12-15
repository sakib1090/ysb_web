"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Clock, X, ArrowRight, User, Building2, GraduationCap, CalendarDays, Sparkles, BookOpen, School } from "lucide-react";
import { placeLabel, type Catalog } from "@ysb/shared";
import { actions, useCatalog, useDemo } from "@/lib/store";
import { useT } from "./providers";

export type SearchHit = { type: string; title: string; sub: string; href: string };
const icons: Record<string, React.ElementType> = { Founders: User, Startups: Building2, Mentors: GraduationCap, Institutions: School, Events: CalendarDays, Opportunities: Sparkles, Learning: BookOpen };

/** Public-safe search index: only public fields are indexed (no contact details). */
export function searchAll(q: string, { founders, businesses, mentors, institutions, events, opportunities, learning }: Catalog): SearchHit[] {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  const m = (...f: string[]) => f.some((x) => x.toLowerCase().includes(s));
  return [
    ...founders.filter((f) => m(f.name, f.headline, f.skills.join(" "), placeLabel(f.districtId))).map((f) => ({ type: "Founders", title: f.name, sub: f.headline, href: `/founders/${f.slug}` })),
    ...businesses.filter((b) => m(b.name, b.tagline, b.category, placeLabel(b.districtId))).map((b) => ({ type: "Startups", title: b.name, sub: `${b.category} · ${placeLabel(b.districtId)}`, href: `/startups/${b.slug}` })),
    ...mentors.filter((x) => m(x.name, x.title, x.expertise.join(" "))).map((x) => ({ type: "Mentors", title: x.name, sub: x.title, href: `/mentors/${x.slug}` })),
    ...institutions.filter((i) => m(i.name, placeLabel(i.districtId))).map((i) => ({ type: "Institutions", title: i.name, sub: `${i.type} · ${placeLabel(i.districtId)}`, href: `/campus/${i.slug}` })),
    ...events.filter((e) => m(e.title, e.type, placeLabel(e.districtId))).map((e) => ({ type: "Events", title: e.title, sub: e.type, href: `/events/${e.slug}` })),
    ...opportunities.filter((o) => m(o.title, o.org, o.type)).map((o) => ({ type: "Opportunities", title: o.title, sub: `${o.type} · ${o.org}`, href: `/opportunities/${o.slug}` })),
    ...learning.filter((l) => m(l.title, l.topic)).map((l) => ({ type: "Learning", title: l.title, sub: `${l.format} · ${l.topic}`, href: `/learn/${l.slug}` })),
  ];
}

export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const recent = useDemo((s) => s.recentSearches);
  const input = useRef<HTMLInputElement>(null);
  const catalog = useCatalog();
  const hits = useMemo(() => searchAll(q, catalog).slice(0, 12), [q, catalog]);

  useEffect(() => {
    if (open) {
      setQ("");
      setActive(0);
      setTimeout(() => input.current?.focus(), 10);
    }
  }, [open]);

  if (!open) return null;
  const go = (href: string) => {
    if (q.trim()) actions.pushSearch(q.trim());
    onClose();
    router.push(href);
  };
  const grouped = hits.reduce<Record<string, SearchHit[]>>((a, h) => ((a[h.type] ||= []).push(h), a), {});
  let idx = -1;

  return (
    <div className="fixed inset-0 z-[85] flex items-start justify-center p-4 pt-[10vh]">
      <div className="animate-fade absolute inset-0 bg-navy/40 backdrop-blur-[2px]" onClick={onClose} />
      <div role="dialog" aria-label="Search" className="animate-pop relative w-full max-w-xl overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-[var(--shadow-pop)]">
        <div className="flex items-center gap-3 border-b border-ink-100 px-4">
          <Search className="size-5 text-ink-400" />
          <input
            ref={input}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "ArrowDown") setActive((a) => Math.min(a + 1, hits.length - 1));
              if (e.key === "ArrowUp") setActive((a) => Math.max(a - 1, 0));
              if (e.key === "Enter") hits[active] ? go(hits[active].href) : q.trim() && go(`/search?q=${encodeURIComponent(q.trim())}`);
            }}
            placeholder={t("search.placeholder")}
            className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-400"
            aria-label="Search query"
          />
          <kbd className="hidden rounded border border-ink-200 px-1.5 py-0.5 text-[11px] text-ink-500 sm:block">ESC</kbd>
        </div>
        <div className="max-h-[55vh] overflow-y-auto p-2">
          {!q && (
            <div className="p-2">
              {recent.length > 0 && (
                <>
                  <div className="mb-1 flex items-center justify-between px-2">
                    <p className="text-xs font-medium text-ink-500">Recent searches</p>
                    <button className="text-xs text-ink-400 hover:text-ink-700" onClick={() => actions.clearSearches()}>
                      Clear
                    </button>
                  </div>
                  {recent.map((r) => (
                    <button key={r} onClick={() => setQ(r)} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-sm text-ink-700 hover:bg-ink-100">
                      <Clock className="size-4 text-ink-400" /> {r}
                    </button>
                  ))}
                </>
              )}
              <p className="mt-3 mb-1 px-2 text-xs font-medium text-ink-500">Try</p>
              <div className="flex flex-wrap gap-1.5 px-2">
                {["Agriculture", "Women founder", "Rajshahi", "Pitch", "Grant", "Pricing"].map((s) => (
                  <button key={s} onClick={() => setQ(s)} className="rounded-full border border-ink-200 px-3 py-1 text-xs text-ink-700 hover:border-brand-600 hover:text-brand-700">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          {q && hits.length === 0 && (
            <div className="px-4 py-10 text-center text-sm text-ink-500">
              No results for “{q}”. Try a district, industry or name.
            </div>
          )}
          {Object.entries(grouped).map(([type, list]) => (
            <div key={type} className="mb-1">
              <p className="px-3 pt-2 pb-1 text-xs font-medium text-ink-500">{type}</p>
              {list.map((h) => {
                idx++;
                const I = icons[h.type] ?? Search;
                const my = idx;
                return (
                  <button key={h.href} onMouseEnter={() => setActive(my)} onClick={() => go(h.href)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left ${active === my ? "bg-brand-50" : ""}`}>
                    <span className="flex size-8 items-center justify-center rounded-lg border border-ink-200 bg-white">
                      <I className="size-4 text-ink-500" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink-900">{h.title}</span>
                      <span className="block truncate text-xs text-ink-500">{h.sub}</span>
                    </span>
                    {active === my && <ArrowRight className="size-4 text-brand-700" />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        {q && (
          <button onClick={() => go(`/search?q=${encodeURIComponent(q.trim())}`)} className="flex w-full items-center justify-between border-t border-ink-100 px-4 py-3 text-sm text-brand-700 hover:bg-ink-50">
            See all results with filters <ArrowRight className="size-4" />
          </button>
        )}
      </div>
      <button className="sr-only" onClick={onClose}>
        <X /> Close
      </button>
    </div>
  );
}
