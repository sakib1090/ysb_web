import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPreview } from "@ysb/core/services/content";
import { renderMarkdown } from "@ysb/core/cms/markdown";
import { formatDate } from "@ysb/shared";
import { catalog } from "@/lib/data";
import { Sections } from "@/components/cms/sections";
import { ArticleView } from "@/components/cms/article";
import { PageHero } from "@/components/site/page-hero";
import { Card } from "@/components/ui/primitives";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";

/** Unpublished content from a signed 30-minute link made in the Admin Panel. Never indexed. */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Preview", robots: { index: false, follow: false } };

export default async function Preview({ params }: { params: Promise<{ token: string }> }) {
  const p = await getPreview((await params).token).catch(() => null);
  if (!p) notFound();
  return (
    <>
      <div className="sticky top-0 z-[60] border-b border-amber-300 bg-amber-100 text-center text-sm text-amber-900">
        <p className="container-page py-2">
          <span className="font-semibold">Preview</span> · unpublished changes · link expires {new Date(p.expiresAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" })} (Bangladesh time)
        </p>
      </div>
      <SiteHeader />
      <main id="main">
        {p.kind === "page" && <Sections page={p.page} modules={p.modules} catalog={await catalog()} />}
        {p.kind === "article" && <ArticleView a={p.article} crumbs={[{ label: p.article.kind === "news" ? "News" : "Stories" }]} />}
        {p.kind === "policy" && (
          <>
            <PageHero eyebrow="Policies" title={p.policy.title} />
            <section className="container-page max-w-3xl py-12">
              <Card className="p-8">
                <div className="prose-ysb" dangerouslySetInnerHTML={{ __html: renderMarkdown(p.policy.body) }} />
                <p className="mt-8 border-t border-ink-100 pt-4 text-xs text-ink-400">Next version {p.policy.version + 1}{p.policy.effectiveDate ? ` · current effective ${formatDate(p.policy.effectiveDate)}` : ""}</p>
              </Card>
            </section>
          </>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
