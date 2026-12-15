import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { defaultPolicies, formatDate } from "@ysb/shared";
import { renderMarkdown } from "@ysb/core/cms/markdown";
import { getPublicPolicy } from "@ysb/core/services/content";
import { PageHero } from "@/components/site/page-hero";
import { Alert, Card } from "@/components/ui/primitives";

/** Policies are versioned in the Admin Panel (Website content → Policies). */
export const dynamic = "force-dynamic";

async function load(slug: string) {
  const live = await getPublicPolicy(slug).catch(() => undefined);
  if (live !== undefined) return live;
  // Database unreachable or not migrated yet: show the starting text.
  const d = defaultPolicies().find((p) => p.slug === slug);
  return d ? { slug, title: d.title, body: d.body, version: 1, effectiveDate: null, legalReviewed: false } : null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await load((await params).slug);
  return p ? { title: p.title } : {};
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const p = await load((await params).slug);
  if (!p) notFound();
  return (
    <>
      <PageHero eyebrow="Policies" title={p.title} crumbs={[{ label: "Policies" }, { label: p.title }]} />
      <section className="container-page max-w-3xl py-12">
        {!p.legalReviewed && <Alert tone="warning" title="Draft for consultation">This policy has not been legally reviewed yet. It does not claim compliance with any law.</Alert>}
        <Card className="mt-6 p-8">
          <div className="prose-ysb" dangerouslySetInnerHTML={{ __html: renderMarkdown(p.body) }} />
          <p className="mt-8 border-t border-ink-100 pt-4 text-xs text-ink-400">
            Version {p.version}
            {p.effectiveDate ? ` · effective ${formatDate(p.effectiveDate)}` : ""}
          </p>
        </Card>
      </section>
    </>
  );
}
