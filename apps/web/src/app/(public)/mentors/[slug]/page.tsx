import type { Metadata } from "next";
import { MapPin, Clock, Briefcase } from "lucide-react";
import { placeLabel, stageLabels } from "@ysb/shared";
import { notFound } from "next/navigation";
import { catalog } from "@/lib/data";
import { Avatar, Badge, Card, CardHeader } from "@/components/ui/primitives";
import { Cover, VerificationBadge } from "@/components/ui/domain";
import { MentorRequest, ReportButton } from "@/components/site/actions";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const slug = (await params).slug;
  const m = (await catalog()).mentors.find((x) => x.slug === slug);
  if (!m) return {};
  return { title: `${m.name} — Mentor`, description: m.bio };
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const cat = await catalog();
  const { mentors } = cat;
  const m = mentors.find((x) => x.slug === slug);
  if (!m) notFound();
  const avail = { open: "Accepting requests", limited: "Limited availability", paused: "Not accepting requests right now" }[m.availability];
  return (
    <div className="pb-20">
      <Cover seed={m.slug} className="h-40" />
      <div className="container-page grid gap-8 lg:grid-cols-[1fr_320px]">
        <div>
          <Card className="relative z-10 -mt-14 p-6 md:p-8">
            <Avatar name={m.name} size={88} ring className="-mt-20" />
            <h1 className="mt-4 flex items-center gap-2 text-3xl font-semibold tracking-tight">
              {m.name} {m.verified && <VerificationBadge status="verified" />}
            </h1>
            <p className="mt-1 text-ink-700">{m.title} · {m.org}</p>
            <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-500">
              <span className="flex items-center gap-1"><MapPin className="size-4" /> {placeLabel(m.districtId)}</span>
              <span className="flex items-center gap-1"><Briefcase className="size-4" /> {m.years} years experience</span>
              <span className="flex items-center gap-1"><Clock className="size-4" /> {m.sessions} sessions on YSB</span>
            </p>
          </Card>
          <Card className="mt-6">
            <CardHeader title="About" />
            <div className="space-y-5 p-5">
              <p className="leading-relaxed text-ink-700">{m.bio}</p>
              <div>
                <p className="mb-2 text-sm font-medium">Expertise</p>
                <div className="flex flex-wrap gap-1.5">{m.expertise.map((e) => <Badge key={e} tone="green">{e}</Badge>)}</div>
              </div>
              <div>
                <p className="mb-2 text-sm font-medium">Mentorship topics</p>
                <div className="flex flex-wrap gap-1.5">{m.topics.map((e) => <Badge key={e} tone="outline">{e}</Badge>)}</div>
              </div>
              <div>
                <p className="mb-2 text-sm font-medium">Preferred mentee stage</p>
                <p className="text-sm text-ink-700">{m.preferredStages.map((s) => stageLabels[s]).join(" · ")}</p>
              </div>
              <div>
                <p className="mb-2 text-sm font-medium">Industries</p>
                <p className="text-sm text-ink-700">{m.industries.join(" · ")}</p>
              </div>
            </div>
          </Card>
        </div>
        <aside className="relative z-10 space-y-4 lg:pt-6">
          <Card className="space-y-4 p-5">
            <div>
              <p className="text-sm text-ink-500">Availability</p>
              <p className="font-medium">{avail}</p>
            </div>
            <MentorRequest m={m} />
            <p className="text-xs text-ink-500">Requests are not guaranteed. Sessions are scheduled through YSB; personal contact details stay private.</p>
            <div className="border-t border-ink-100 pt-4"><ReportButton subject={m.name} /></div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
