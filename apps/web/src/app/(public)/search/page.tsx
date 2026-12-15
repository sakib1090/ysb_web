"use client";
import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search as SearchIcon, SearchX } from "lucide-react";
import { searchAll } from "@/components/site/search";
import { PageHero } from "@/components/site/page-hero";
import { Badge, Card, EmptyState, Input, Pagination } from "@/components/ui/primitives";
import { actions, useCatalog } from "@/lib/store";
import { cn } from "@/lib/cn";

const cats = ["All", "Founders", "Startups", "Mentors", "Institutions", "Events", "Opportunities", "Learning"];
function Inner() {
  const initial = useSearchParams().get("q") ?? "";
  const [q, setQ] = useState(initial);
  const [cat, setCat] = useState("All");
  const [page, setPage] = useState(1);
  const catalog = useCatalog();
  const all = useMemo(() => searchAll(q, catalog), [q, catalog]);
  const hits = all.filter((h) => cat === "All" || h.type === cat);
  const shown = hits.slice((page - 1) * 10, page * 10);
  return (
    <>
      <PageHero eyebrow="Search" title={q ? `Results for “${q}”` : "Search YSB"} crumbs={[{ label: "Search" }]}>
        <form onSubmit={(e) => { e.preventDefault(); if (q.trim()) actions.pushSearch(q.trim()); }} className="relative max-w-2xl">
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-ink-400" />
          <Input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Founders, startups, mentors, institutions, events…" className="h-12 pl-11 text-base" aria-label="Search" />
        </form>
      </PageHero>
      <section className="container-page py-8">
        <div className="mb-6 flex flex-wrap gap-2">
          {cats.map((c) => {
            const n = c === "All" ? all.length : all.filter((h) => h.type === c).length;
            return <button key={c} onClick={() => { setCat(c); setPage(1); }} className={cn("rounded-full border px-3 py-1.5 text-sm", cat === c ? "border-navy bg-navy text-white" : "border-ink-200 bg-white text-ink-700 hover:border-ink-300")}>{c} <span className="opacity-60">{n}</span></button>;
          })}
        </div>
        {!q ? <EmptyState icon={SearchIcon} title="Start typing to search" body="Only public profile fields are searchable. Contact details are never indexed." /> : shown.length ? (
          <Card className="divide-y divide-ink-100">
            {shown.map((h) => (
              <Link key={h.href} href={h.href} className="flex items-center gap-4 px-5 py-4 hover:bg-ink-50">
                <div className="min-w-0 flex-1"><p className="font-medium">{h.title}</p><p className="truncate text-sm text-ink-500">{h.sub}</p></div>
                <Badge tone="outline">{h.type}</Badge>
              </Link>
            ))}
          </Card>
        ) : <EmptyState icon={SearchX} title="No results" body="Try a broader term, a district name, or a sector." />}
        <Pagination page={page} pages={Math.ceil(hits.length / 10)} onChange={setPage} />
      </section>
    </>
  );
}
export default function Page() {
  return <Suspense><Inner /></Suspense>;
}
