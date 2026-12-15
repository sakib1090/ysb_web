import { jsonLdHtml } from "@ysb/core/json-ld";
import type { Metadata } from "next";
import { CalendarDays, Clock, MapPin, Building, Users, ExternalLink } from "lucide-react";
import { formatDate, placeLabel } from "@ysb/shared";
import { notFound } from "next/navigation";
import { catalog } from "@/lib/data";
import { Avatar, Badge, Card, CardHeader } from "@/components/ui/primitives";
import { Cover } from "@/components/ui/domain";
import { EventRegistration } from "@/components/site/actions";
import Link from "next/link";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const slug = (await params).slug;
  const e = (await catalog()).events.find((x) => x.slug === slug);
  if (!e) return {};
  return { title: e.title, description: e.summary, alternates: { canonical: `/events/${e.slug}` } };
}
const faqs = [
  ["Is there a dress code?", "Smart casual. Come as you'd meet a potential customer."],
  ["Can I bring a teammate?", "Each attendee registers individually unless team registration is enabled."],
  ["Is the venue accessible?", "We confirm step-free access with every venue. Tell us your needs during registration."],
];
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const cat = await catalog();
  const { events } = cat;
  const e = events.find((x) => x.slug === slug);
  if (!e) notFound();
  const jsonLd = { "@context": "https://schema.org", "@type": "Event", name: e.title, startDate: e.date, eventAttendanceMode: e.mode, location: { "@type": "Place", name: e.venue }, organizer: { "@type": "Organization", name: e.organizer } };
  return (
    <div className="pb-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
      <div className="relative bg-navy text-white">
        <Cover seed={e.slug} dark className="absolute inset-0" />
        <div className="container-page relative py-14 lg:py-20">
          <nav className="text-sm text-white/60"><Link href="/events" className="hover:underline">Events</Link> / {e.type}</nav>
          <Badge className="mt-6 bg-white/10 text-white">{e.type} · {e.mode}</Badge>
          <h1 className="mt-4 max-w-3xl text-balance text-4xl font-semibold tracking-tight md:text-5xl">{e.title}</h1>
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-white/80">
            <span className="flex items-center gap-1.5"><CalendarDays className="size-4" /> {formatDate(e.date)}</span>
            <span className="flex items-center gap-1.5"><Clock className="size-4" /> {e.time}</span>
            <span className="flex items-center gap-1.5"><MapPin className="size-4" /> {e.mode === "Online" ? "Online" : placeLabel(e.districtId)}</span>
          </div>
        </div>
      </div>
      <div className="container-page grid gap-8 py-10 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card className="p-6"><p className="text-lg leading-relaxed text-ink-700">{e.summary}</p></Card>
          <Card>
            <CardHeader title="Agenda" />
            <ol className="divide-y divide-ink-100">
              {e.agenda.map((a) => (
                <li key={a.time + a.title} className="flex gap-6 px-5 py-3.5 text-sm"><span className="w-14 shrink-0 font-medium tabular-nums text-ink-500">{a.time}</span><span>{a.title}</span></li>
              ))}
            </ol>
          </Card>
          {e.speakers.length > 0 && (
            <Card>
              <CardHeader title="Speakers" />
              <div className="grid gap-px bg-ink-100 sm:grid-cols-2">
                {e.speakers.map((s) => (
                  <div key={s.name} className="flex items-center gap-3 bg-white p-4"><Avatar name={s.name} size={40} /><div><p className="text-sm font-medium">{s.name}</p><p className="text-xs text-ink-500">{s.role}</p></div></div>
                ))}
              </div>
            </Card>
          )}
          <div className="grid gap-6 md:grid-cols-2">
            <Card className="p-5">
              <p className="flex items-center gap-2 font-medium"><Users className="size-4 text-ink-400" /> Eligibility</p>
              <p className="mt-2 text-sm text-ink-700">{e.eligibility}</p>
            </Card>
            <Card className="p-5">
              <p className="flex items-center gap-2 font-medium"><Building className="size-4 text-ink-400" /> Venue & organiser</p>
              <p className="mt-2 text-sm text-ink-700">{e.venue}</p>
              <p className="mt-1 text-sm text-ink-500">Organised by {e.organizer}</p>
              {e.mode !== "Online" && <p className="mt-3 flex items-center gap-1 text-xs text-ink-500"><ExternalLink className="size-3.5" /> Map link published with confirmed venue</p>}
            </Card>
          </div>
          <Card>
            <CardHeader title="Participant guidelines & FAQs" />
            <div className="divide-y divide-ink-100">
              {faqs.map(([q, a]) => (
                <details key={q} className="group px-5 py-4">
                  <summary className="cursor-pointer list-none text-sm font-medium marker:hidden">{q}</summary>
                  <p className="mt-2 text-sm text-ink-500">{a}</p>
                </details>
              ))}
            </div>
          </Card>
        </div>
        <aside className="lg:sticky lg:top-24 lg:self-start"><EventRegistration e={e} /></aside>
      </div>
    </div>
  );
}
