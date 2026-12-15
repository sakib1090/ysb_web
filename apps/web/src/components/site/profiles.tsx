"use client";
import Link from "next/link";
import { Globe, MapPin, GraduationCap, Languages, Award, Users, Briefcase, Pencil, Building2, CalendarDays, Target, Package, Trophy } from "lucide-react";
import { useEffect } from "react";
import { placeLabel, stageLabels, formatDate, type Business, type Founder } from "@ysb/shared";
import { allBusinesses, currentPersona, useDemo } from "@/lib/store";
import { api } from "@/lib/api";
import { Avatar, Badge, Button, Card, CardHeader, EmptyState, Logo } from "../ui/primitives";
import { BusinessCard, ConnectButton, Cover, FounderCard, StageBadge, VerificationBadge } from "../ui/domain";
import { CollaborateButton, FollowButton, ReportButton, SafeContactNote } from "./actions";

export function FounderProfile({ slug }: { slug: string }) {
  const s = useDemo((s) => s);
  const founders = s.catalog.founders;
  const base = founders.find((f) => f.slug === slug);
  const isMe = !!base && currentPersona(s)?.founderId === base.id;
  useEffect(() => {
    // Count a profile view (server de-duplicates per visitor and ignores the owner).
    if (base && !isMe) void api("POST", `/founders/${base.id}/views`).catch(() => undefined);
  }, [base?.id, isMe]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!base)
    return (
      <div className="container-page py-20">
        <EmptyState icon={Users} title="Profile not available" body="This profile may be private or no longer listed." action={<Button href="/founders">Back to directory</Button>} />
      </div>
    );
  const f: Founder = { ...base, ...s.profileEdits[base.id] };
  const me = isMe;
  const biz = allBusinesses(s).filter((b) => b.founderIds.includes(f.id));
  const mutual = founders.filter((x) => x.id !== f.id && s.connections[x.id] === "accepted" && x.interests.some((i) => f.interests.includes(i))).slice(0, 3);
  const similar = founders.filter((x) => x.id !== f.id && x.interests.some((i) => f.interests.includes(i))).slice(0, 3);
  const showEdu = !me || s.privacy.education;

  return (
    <div className="pb-20">
      <Cover seed={f.slug + "cover"} dark className="h-44 md:h-56" />
      <div className="container-page">
        <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
          <div className="min-w-0">
            <Card className="relative z-10 -mt-16 p-6 md:p-8">
              <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
                <div>
                  <Avatar name={f.name} size={96} ring className="-mt-20 md:-mt-24" />
                  <h1 className="mt-4 flex flex-wrap items-center gap-2 text-3xl font-semibold tracking-tight">
                    {f.name} <VerificationBadge status={f.verification} />
                  </h1>
                  <p className="mt-1 text-ink-700">{f.headline}</p>
                  <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-500">
                    <span className="flex items-center gap-1">
                      <MapPin className="size-4" /> {placeLabel(f.districtId)}
                    </span>
                    <span>{f.founderType}</span>
                    <span>Member since {formatDate(f.joined, "en")}</span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {me ? (
                    <Button href="/dashboard/profile" variant="outline">
                      <Pencil className="size-4" /> Edit profile
                    </Button>
                  ) : (
                    <>
                      <ConnectButton founder={f} size="md" />
                      <FollowButton founder={f} />
                      <CollaborateButton founder={f} />
                    </>
                  )}
                </div>
              </div>
              {mutual.length > 0 && !me && (
                <p className="mt-5 flex items-center gap-2 border-t border-ink-100 pt-4 text-sm text-ink-500">
                  <span className="flex -space-x-2">
                    {mutual.map((m) => (
                      <Avatar key={m.id} name={m.name} size={24} ring />
                    ))}
                  </span>
                  Shared interests with {mutual.map((m) => m.name.split(" ")[0]).join(", ")} in your network
                </p>
              )}
            </Card>

            <Card className="mt-6">
              <CardHeader title="About" />
              <div className="space-y-5 p-5">
                <p className="leading-relaxed text-ink-700">{f.bio}</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  {showEdu && (
                    <div className="flex gap-3">
                      <GraduationCap className="mt-0.5 size-5 text-ink-400" />
                      <div>
                        <p className="text-sm font-medium">{f.education}</p>
                        <p className="text-sm text-ink-500">{f.institution}</p>
                      </div>
                    </div>
                  )}
                  <div className="flex gap-3">
                    <Languages className="mt-0.5 size-5 text-ink-400" />
                    <div>
                      <p className="text-sm font-medium">Languages</p>
                      <p className="text-sm text-ink-500">{f.languages.join(", ")}</p>
                    </div>
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-sm font-medium">Skills</p>
                  <div className="flex flex-wrap gap-1.5">
                    {f.skills.map((x) => (
                      <Badge key={x} tone="outline">
                        {x}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-sm font-medium">Entrepreneurial interests</p>
                  <div className="flex flex-wrap gap-1.5">
                    {f.interests.map((x) => (
                      <Badge key={x} tone="green">
                        {x}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </Card>

            <section className="mt-6">
              <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold tracking-tight">
                <Briefcase className="size-5 text-ink-400" /> Business portfolio <span className="text-sm font-normal text-ink-500">({biz.length})</span>
              </h2>
              {biz.length ? (
                <div className="grid gap-5 sm:grid-cols-2">
                  {biz.map((b) => (
                    <BusinessCard key={b.id} b={b} href={b.ownerId ? `/startups/view?id=${b.id}` : undefined} />
                  ))}
                </div>
              ) : (
                <EmptyState icon={Building2} title="No public ventures yet" body="Ventures appear here once added and set to public." />
              )}
            </section>

            {f.achievements.length > 0 && (
              <Card className="mt-6">
                <CardHeader title="Achievements & awards" />
                <ul className="divide-y divide-ink-100">
                  {f.achievements.map((a) => (
                    <li key={a} className="flex items-center gap-3 px-5 py-3 text-sm">
                      <Award className="size-4 text-brand-700" /> {a}
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>

          <aside className="relative z-10 space-y-6 lg:pt-6">
            <Card className="p-5">
              <p className="text-sm font-medium">Contact & safety</p>
              <div className="mt-3">
                <SafeContactNote />
              </div>
              {f.openToCofounder && (
                <p className="mt-4 flex items-center gap-2 rounded-xl bg-brand-50 p-3 text-sm text-brand-800">
                  <Users className="size-4" /> Open to co-founder conversations
                </p>
              )}
              {f.mentorshipInterests && (
                <div className="mt-4">
                  <p className="text-xs font-medium text-ink-500">Looking for mentorship on</p>
                  <p className="mt-1 text-sm">{f.mentorshipInterests.join(" · ")}</p>
                </div>
              )}
              <div className="mt-4 border-t border-ink-100 pt-4">
                <ReportButton subject={f.name} subjectType="founder" subjectId={f.id} />
              </div>
            </Card>
            <div>
              <p className="mb-3 text-sm font-medium">Similar founders</p>
              <div className="space-y-3">
                {similar.map((x) => (
                  <Link key={x.id} href={`/founders/${x.slug}`} className="flex items-center gap-3 rounded-xl border border-ink-200 bg-white p-3 hover:border-ink-300">
                    <Avatar name={x.name} size={36} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{x.name}</p>
                      <p className="truncate text-xs text-ink-500">{x.headline}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

export function BusinessProfile({ id }: { id: string }) {
  const s = useDemo((s) => s);
  const b = allBusinesses(s).find((x) => x.id === id || x.slug === id);
  const me = currentPersona(s)?.founderId;
  if (!b)
    return (
      <div className="container-page py-20">
        <EmptyState icon={Building2} title="Business not found" body="It may have been removed or is not publicly listed." action={<Button href="/startups">Back to directory</Button>} />
      </div>
    );
  const fs = b.founderIds.map((fid) => s.catalog.founders.find((x) => x.id === fid)).filter(Boolean) as Founder[];
  const canEdit = !!me && b.founderIds.includes(me);
  const related = allBusinesses(s).filter((x) => x.category === b.category && x.id !== b.id).slice(0, 3);
  return <BusinessBody b={b} fs={fs} canEdit={canEdit} related={related} />;
}

function BusinessBody({ b, fs, canEdit, related }: { b: Business; fs: Founder[]; canEdit: boolean; related: Business[] }) {
  return (
    <div className="pb-20">
      <Cover seed={b.slug} className="h-44 md:h-56" />
      <div className="container-page">
        <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
          <div className="min-w-0">
            <Card className="relative z-10 -mt-16 p-6 md:p-8">
              <Logo name={b.name} size={84} className="-mt-16 ring-4 ring-white md:-mt-20" />
              <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div>
                  <h1 className="flex flex-wrap items-center gap-2 text-3xl font-semibold tracking-tight">
                    {b.name} <VerificationBadge status={b.verification} />
                  </h1>
                  <p className="mt-1 text-lg text-ink-700">{b.tagline}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Badge tone="green">{b.category}</Badge>
                    <StageBadge stage={b.stage} />
                    <Badge tone="outline">{b.model}</Badge>
                  </div>
                </div>
                {canEdit && (
                  <Button href={`/dashboard/businesses/edit?id=${b.id}`} variant="outline">
                    <Pencil className="size-4" /> Manage business
                  </Button>
                )}
              </div>
              <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-ink-100 pt-5 text-sm md:grid-cols-4">
                {[
                  [MapPin, "Headquarters", placeLabel(b.districtId)],
                  [CalendarDays, "Founded", String(b.founded)],
                  [Target, "Stage", stageLabels[b.stage]],
                  [Globe, "Website", b.website ?? "—"],
                ].map(([I, l, v]) => {
                  const Icon = I as React.ElementType;
                  return (
                    <div key={l as string}>
                      <dt className="flex items-center gap-1.5 text-ink-500">
                        <Icon className="size-4" /> {l as string}
                      </dt>
                      <dd className="mt-1 truncate font-medium">{v as string}</dd>
                    </div>
                  );
                })}
              </dl>
            </Card>
            <Card className="mt-6">
              <CardHeader title="About the business" />
              <div className="space-y-5 p-5">
                <p className="leading-relaxed text-ink-700">{b.description}</p>
                {b.targetMarket && (
                  <p className="text-sm">
                    <span className="font-medium">Target market:</span> <span className="text-ink-700">{b.targetMarket}</span>
                  </p>
                )}
                {b.products.length > 0 && (
                  <div>
                    <p className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                      <Package className="size-4 text-ink-400" /> Products & services
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {b.products.map((p) => (
                        <Badge key={p} tone="outline">
                          {p}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </Card>
            <Card className="mt-6">
              <CardHeader title="Founders & team" description={`${fs.length} founder${fs.length > 1 ? "s" : ""} · ${b.team.length} team member${b.team.length === 1 ? "" : "s"}`} />
              <div className="grid gap-px bg-ink-100 sm:grid-cols-2">
                {fs.map((f) => (
                  <Link key={f.id} href={`/founders/${f.slug}`} className="flex items-center gap-3 bg-white p-4 hover:bg-ink-50">
                    <Avatar name={f.name} size={40} />
                    <div>
                      <p className="text-sm font-medium">{f.name}</p>
                      <p className="text-xs text-ink-500">Founder</p>
                    </div>
                  </Link>
                ))}
                {b.team.map((t) => (
                  <div key={t.name} className="flex items-center gap-3 bg-white p-4">
                    <Avatar name={t.name} size={40} />
                    <div>
                      <p className="text-sm font-medium">{t.name}</p>
                      <p className="text-xs text-ink-500">{t.role}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
            {b.achievements.length > 0 && (
              <Card className="mt-6">
                <CardHeader title="Achievements" />
                <ul className="divide-y divide-ink-100">
                  {b.achievements.map((a) => (
                    <li key={a} className="flex items-center gap-3 px-5 py-3 text-sm">
                      <Trophy className="size-4 text-brand-700" /> {a}
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
          <aside className="relative z-10 space-y-6 lg:pt-6">
            <Card className="p-5">
              <p className="text-sm font-medium">Contact preferences</p>
              <p className="mt-2 text-sm text-ink-500">This business accepts partnership and buyer inquiries through YSB collaboration requests.</p>
              {fs[0] && (
                <div className="mt-4">
                  <ConnectButton founder={fs[0]} full size="md" />
                </div>
              )}
              <div className="mt-4 border-t border-ink-100 pt-4">
                <ReportButton subject={b.name} subjectType="business" subjectId={b.id} />
              </div>
            </Card>
            {related.length > 0 && (
              <div>
                <p className="mb-3 text-sm font-medium">More in {b.category}</p>
                <div className="space-y-3">
                  {related.map((x) => (
                    <Link key={x.id} href={x.ownerId ? `/startups/view?id=${x.id}` : `/startups/${x.slug}`} className="flex items-center gap-3 rounded-xl border border-ink-200 bg-white p-3 hover:border-ink-300">
                      <Logo name={x.name} size={36} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{x.name}</p>
                        <p className="truncate text-xs text-ink-500">{x.tagline}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}

export { FounderCard };
