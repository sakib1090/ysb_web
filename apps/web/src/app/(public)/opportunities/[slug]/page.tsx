import type { Metadata } from "next";
import { CalendarDays, MapPin, Building2, FileText } from "lucide-react";
import { formatDate, formatBDT } from "@ysb/shared";
import { notFound } from "next/navigation";
import { catalog } from "@/lib/data";
import { Badge, Card, CardHeader } from "@/components/ui/primitives";
import { PageHero } from "@/components/site/page-hero";
import { OpportunityActions } from "@/components/site/actions";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const slug = (await params).slug;
  const o = (await catalog()).opportunities.find((x) => x.slug === slug);
  if (!o) return {};
  return { title: o.title, description: o.description };
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const cat = await catalog();
  const { opportunities } = cat;
  const o = opportunities.find((x) => x.slug === slug);
  if (!o) notFound();
  return (
    <>
      <PageHero eyebrow={o.type} title={o.title} crumbs={[{ label: "Opportunities", href: "/opportunities" }, { label: o.type }]}>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-500">
          <span className="flex items-center gap-1.5"><Building2 className="size-4" /> {o.org}</span>
          <span className="flex items-center gap-1.5"><MapPin className="size-4" /> {o.location}</span>
          <span className="flex items-center gap-1.5"><CalendarDays className="size-4" /> Deadline {formatDate(o.deadline)}</span>
          <Badge tone={o.status === "Open" ? "green" : o.status === "Closed" ? "neutral" : "amber"}>{o.status}</Badge>
        </div>
      </PageHero>
      <section className="container-page grid gap-8 py-10 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card className="p-6"><p className="leading-relaxed text-ink-700">{o.description}</p>{o.amountBDT && <p className="mt-4 text-sm"><span className="font-medium">Value:</span> {formatBDT(o.amountBDT)}{o.type === "Internship" || o.type === "Job" || o.type === "Fellowship" ? " per month" : ""}</p>}</Card>
          <Card><CardHeader title="Eligibility" /><p className="p-5 text-sm text-ink-700">{o.eligibility}</p></Card>
          <Card>
            <CardHeader title="Required documents" />
            {o.documents.length ? <ul className="divide-y divide-ink-100">{o.documents.map((d) => <li key={d} className="flex items-center gap-2 px-5 py-3 text-sm"><FileText className="size-4 text-ink-400" /> {d}</li>)}</ul> : <p className="p-5 text-sm text-ink-500">No documents required.</p>}
          </Card>
          <Card><CardHeader title="Contact" /><p className="p-5 text-sm text-ink-700">Questions go to the organiser via the application page. Contact details are published by the organiser.</p></Card>
        </div>
        <aside className="lg:sticky lg:top-24 lg:self-start"><OpportunityActions o={o} /></aside>
      </section>
    </>
  );
}
