import { jsonLdHtml } from "@ysb/core/json-ld";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { catalog } from "@/lib/data";
import { BusinessProfile } from "@/components/site/profiles";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const slug = (await params).slug;
  const b = (await catalog()).businesses.find((x) => x.slug === slug);
  if (!b) return {};
  return { title: `${b.name} — ${b.tagline}`, description: b.description, alternates: { canonical: `/startups/${b.slug}` } };
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const cat = await catalog();
  const { businesses } = cat;
  const b = businesses.find((x) => x.slug === slug);
  if (!b) notFound();
  const jsonLd = { "@context": "https://schema.org", "@type": "Organization", name: b.name, description: b.tagline, foundingDate: String(b.founded) };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
      <BusinessProfile id={b.id} />
    </>
  );
}
