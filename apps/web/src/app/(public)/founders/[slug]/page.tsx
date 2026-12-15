import { jsonLdHtml } from "@ysb/core/json-ld";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { catalog } from "@/lib/data";
import { FounderProfile } from "@/components/site/profiles";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const slug = (await params).slug;
  const f = (await catalog()).founders.find((x) => x.slug === slug);
  if (!f) return {};
  return { title: `${f.name} — ${f.headline}`, description: f.bio, alternates: { canonical: `/founders/${f.slug}` } };
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const cat = await catalog();
  const { founders } = cat;
  const f = founders.find((x) => x.slug === slug);
  if (!f) notFound();
  const jsonLd = { "@context": "https://schema.org", "@type": "Person", name: f.name, description: f.headline };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
      <FounderProfile slug={slug} />
    </>
  );
}
