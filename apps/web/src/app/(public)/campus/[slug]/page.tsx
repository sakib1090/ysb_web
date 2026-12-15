import type { Metadata } from "next";
import { Globe, MapPin, Users, CalendarDays, Store, GraduationCap } from "lucide-react";
import { placeLabel } from "@ysb/shared";
import { notFound } from "next/navigation";
import { catalog } from "@/lib/data";
import { Alert, Avatar, Badge, Button, Card, CardHeader } from "@/components/ui/primitives";
import { EventCard } from "@/components/ui/domain";
import { PageHero } from "@/components/site/page-hero";
import { JoinClubButton } from "@/components/site/actions";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const slug = (await params).slug;
  const i = (await catalog()).institutions.find((x) => x.slug === slug);
  if (!i) return {};
  return { title: i.name, description: `${i.name} — YSB Campus Network` };
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const cat = await catalog();
  const { institutions, clubs, events } = cat;
  const i = institutions.find((x) => x.slug === slug);
  if (!i) notFound();
  const c = clubs.find((x) => x.institutionId === i.id);
  const ev = events.filter((e) => c && e.organizer === c.name);
  return (
    <>
      <PageHero eyebrow={`${i.type} · Campus Network`} title={i.name} crumbs={[{ label: "Campus Network", href: "/campus" }, { label: i.name }]}>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-500">
          <span className="flex items-center gap-1.5"><MapPin className="size-4" /> {placeLabel(i.districtId)}</span>
          <span className="flex items-center gap-1.5"><Globe className="size-4" /> {i.website}</span>
          <span className="flex items-center gap-1.5"><GraduationCap className="size-4" /> ~{i.students.toLocaleString("en-IN")} students</span>
          {i.clubStatus === "active" ? <Badge tone="green">Active club</Badge> : i.clubStatus === "pending" ? <Badge tone="amber">Club application under review</Badge> : <Badge>No club yet</Badge>}
        </div>
      </PageHero>
      <section className="container-page py-10">
        {c ? (
          <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
            <div className="space-y-6">
              <Card className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="eyebrow">Campus club</p>
                    <h2 className="mt-1 text-2xl font-semibold tracking-tight">{c.name}</h2>
                    <p className="mt-1 text-sm text-ink-500">Founded {c.founded} · {c.members} members · {c.marketsHeld} Startup Markets held</p>
                  </div>
                  <JoinClubButton clubId={c.id} clubName={c.name} />
                </div>
                <div className="mt-5 flex flex-wrap gap-1.5">{c.activities.map((a) => <Badge key={a} tone="outline">{a}</Badge>)}</div>
              </Card>
              <Card>
                <CardHeader title="Executive committee" />
                <div className="grid gap-px bg-ink-100 sm:grid-cols-2">
                  {[["President", c.president], ["Vice President", c.vicePresident], ["General Secretary", c.generalSecretary], ["Faculty Advisor", c.facultyAdvisor]].map(([r, n]) => (
                    <div key={r} className="flex items-center gap-3 bg-white p-4">
                      <Avatar name={n} size={40} />
                      <div><p className="text-sm font-medium">{n}</p><p className="text-xs text-ink-500">{r}</p></div>
                    </div>
                  ))}
                </div>
              </Card>
              <div>
                <h3 className="mb-4 flex items-center gap-2 font-semibold"><CalendarDays className="size-5 text-ink-400" /> Club events</h3>
                {ev.length ? <div className="grid gap-5 md:grid-cols-2">{ev.map((e) => <EventCard key={e.id} e={e} />)}</div> : <p className="text-sm text-ink-500">No upcoming events published.</p>}
              </div>
            </div>
            <aside className="space-y-4">
              <Card className="p-5">
                <Store className="size-5 text-brand-700" />
                <p className="mt-3 font-medium">Monthly Startup Market</p>
                <p className="mt-1 text-sm text-ink-500">Student ventures can apply for a stall. The club approves participants and announces best-seller results.</p>
                <Button href="/dashboard/club/market" variant="outline" className="mt-4 w-full">Apply for a stall</Button>
              </Card>
              <Alert tone="info" title="Member privacy">Member lists are visible only to club executives and the faculty advisor.</Alert>
            </aside>
          </div>
        ) : (
          <Card className="p-10 text-center">
            <Users className="mx-auto size-8 text-ink-400" />
            <h2 className="mt-4 text-xl font-semibold">{i.clubStatus === "pending" ? "A club application is under review" : "No YSB club here yet"}</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink-500">Students with a faculty advisor can apply to start a club. {i.type === "School" && "School clubs need institutional approval and a safeguarding lead."}</p>
            {i.clubStatus !== "pending" && <Button href="/campus/apply" className="mt-6">Start a club here</Button>}
          </Card>
        )}
      </section>
    </>
  );
}
