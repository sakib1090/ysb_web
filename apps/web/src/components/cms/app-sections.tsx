/**
 * Built-in features placed on CMS pages as "app" sections. Editors can move them, hide them and add a notice
 * above them, but their content comes from the platform.
 */
import Link from "next/link";
import { formatDate, type Catalog } from "@ysb/shared";
import { Badge } from "@/components/ui/primitives";
import { StoryCard } from "@/components/ui/domain";
import { CampusDirectory, EventsBrowser, FounderDirectory, LearningBrowser, MentorDirectory, OpportunityBrowser, StartupDirectory } from "@/components/site/directories";
import { ContactForm } from "@/components/site/forms";

export function AppSection({ app, catalog }: { app: string; catalog?: Catalog }) {
  switch (app) {
    case "founders":
      return <FounderDirectory />;
    case "startups":
      return <StartupDirectory />;
    case "mentors":
      return <MentorDirectory />;
    case "events":
      return <EventsBrowser />;
    case "opportunities":
      return <OpportunityBrowser />;
    case "learn":
      return <LearningBrowser />;
    case "campus":
      return <CampusDirectory />;
    case "contact_form":
      return <ContactForm />;
    case "stories":
      return catalog ? <StoriesList catalog={catalog} /> : null;
    case "news":
      return catalog ? <NewsList catalog={catalog} /> : null;
    default:
      return null;
  }
}

function StoriesList({ catalog }: { catalog: Catalog }) {
  const { stories } = catalog;
  if (!stories.length) return <p className="text-ink-500">No stories published yet.</p>;
  return (
    <>
      <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <StoryCard s={stories[0]} large />
        <div className="grid gap-10">
          {stories.slice(1, 3).map((s) => (
            <StoryCard key={s.id} s={s} />
          ))}
        </div>
      </div>
      {stories.length > 3 && (
        <div className="stagger mt-14 grid gap-10 border-t border-ink-200 pt-14 sm:grid-cols-2 lg:grid-cols-3">
          {stories.slice(3).map((s) => (
            <StoryCard key={s.id} s={s} />
          ))}
        </div>
      )}
    </>
  );
}

function NewsList({ catalog }: { catalog: Catalog }) {
  const { news } = catalog;
  if (!news.length) return <p className="text-ink-500">No announcements yet.</p>;
  return (
    <ul className="mx-auto max-w-4xl divide-y divide-ink-200 border-y border-ink-200">
      {news.map((n) => (
        <li key={n.id} className="grid gap-2 py-7 md:grid-cols-[140px_1fr]">
          <p className="text-sm tabular-nums text-ink-500">{formatDate(n.date)}</p>
          <div>
            <Badge tone="outline">{n.category}</Badge>
            <h2 className="mt-2 text-xl font-semibold tracking-tight">
              <Link href={`/news/${n.slug}`} className="hover:text-brand-800">
                {n.title}
              </Link>
            </h2>
            <p className="mt-1 text-ink-500">{n.excerpt}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
