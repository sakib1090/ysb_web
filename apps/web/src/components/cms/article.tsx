import { formatDate } from "@ysb/shared";
import { renderMarkdown } from "@ysb/core/cms/markdown";
import type { PublicArticle } from "@ysb/core/services/content";
import { jsonLdHtml } from "@ysb/core/json-ld";
import { Badge } from "@/components/ui/primitives";
import { PageHero } from "@/components/site/page-hero";

/** A news article or story body from the CMS (Markdown rendered with raw HTML disabled). */
export function ArticleView({ a, crumbs }: { a: PublicArticle; crumbs: { label: string; href?: string }[] }) {
  const ld = { "@context": "https://schema.org", "@type": a.kind === "news" ? "NewsArticle" : "Article", headline: a.title, datePublished: a.date, author: a.author ? { "@type": "Person", name: a.author } : undefined, description: a.excerpt };
  return (
    <>
      <PageHero eyebrow={a.category} title={a.title} body={a.excerpt} crumbs={[...crumbs, { label: a.title }]} />
      <article className="container-page max-w-3xl py-12">
        <div className="mb-8 flex flex-wrap items-center gap-3 text-sm text-ink-500">
          <Badge tone="outline">{a.category}</Badge>
          <span className="tabular-nums">{formatDate(a.date)}</span>
          {a.author && <span>· {a.author}</span>}
        </div>
        {a.cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={a.cover.url} alt={a.cover.alt} width={a.cover.width ?? undefined} height={a.cover.height ?? undefined} className="mb-10 w-full rounded-[var(--radius-card)] border border-ink-200 object-cover" />
        )}
        <div className="prose-ysb" dangerouslySetInnerHTML={{ __html: renderMarkdown(a.bodyMd) }} />
      </article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(ld) }} />
    </>
  );
}
