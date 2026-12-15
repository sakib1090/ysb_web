import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicArticle } from "@ysb/core/services/content";
import { ArticleView } from "@/components/cms/article";

export const dynamic = "force-dynamic";
const load = (slug: string) => getPublicArticle("news", slug).catch(() => null);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = await load((await params).slug);
  if (!a) return {};
  return { title: a.seo.title || a.title, description: a.seo.description || a.excerpt, ...(a.seo.canonical ? { alternates: { canonical: a.seo.canonical } } : {}), ...(a.seo.noindex ? { robots: { index: false } } : {}) };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const a = await load((await params).slug);
  if (!a) notFound();
  return <ArticleView a={a} crumbs={[{ label: "News", href: "/news" }]} />;
}
