# Admin Panel and website CMS

The Admin Panel is a separate Next.js app (`apps/admin`) served on its own subdomain, for example
`admin.youthstartupbd.org`. It edits the public website (`apps/web`) and holds the platform tools that used to
live under `/admin` on the website. Both apps use the same MongoDB database and the same server code
(`packages/core`). Old `/admin/...` links on the website redirect to the same path on the Admin Panel.

```
youthstartupbd.org  (apps/web)          admin.youthstartupbd.org  (apps/admin)
  public pages ◄── reads live content ──── editors write drafts, review, publish
  member dashboards                         platform tools (users, verification, awards, …)
        └──────────── packages/core ── MongoDB ────────────┘
```

## Who can do what

| Role | Sees | Can |
|---|---|---|
| Editor | Website content | Create and edit drafts, upload media, submit for review |
| Reviewer | Website content | Approve or return items in review. Can't edit or publish |
| Content Manager | Website content | Everything an editor and reviewer can, plus publish, schedule, unpublish, menus, blocks, collections, media management |
| Media Manager | Media library | Upload, replace, describe and delete files |
| Website Admin | Website content, Website settings, Analytics | Everything a Content Manager can, plus website settings |
| National Admin | Everything | All of the above, the platform tools, and the "require approval" rule |

Roles are granted under **Users & roles**. Every content permission is an admin permission, so all staff need
two-factor authentication. The server checks every request; hiding a menu item is only a convenience.

## Signing in

- Staff sign in at the Admin Panel with their normal email and password, then their authenticator code.
- Admin Panel sessions are separate from website sessions: different cookie, sessions marked `admin`, 12 hours
  long (`ADMIN_SESSION_HOURS`). A website session never opens the Admin Panel and an Admin Panel session never
  works on the website. Members without a staff role are refused.
- Losing every staff role ends Admin Panel access at the next request.

## Publishing workflow

Every page, news article and story has a live version (what visitors see) and, while someone is editing, a draft.

```
draft ──submit──► in review ──approve──► approved ──publish──► published
  ▲                   │                     │  └──schedule──► scheduled ──(time)──► published
  └──── return (with a note) ◄──────────────┘
published ──unpublish──► draft (not live)      any ──archive──► archived ──restore──► draft
```

- With **Require approval** on (the default), only approved items go live, except when the publisher can also
  review (Content Manager, Website Admin, National Admin), who may publish their own work directly.
- Saving over an approved item sends it back to draft, so an approval always covers exactly what goes live.
- Built-in pages (home, about, directories…) can't be unpublished, archived or deleted.
- The buttons shown in the editor come from the same `transition()` function the server runs
  (`packages/core/src/cms/workflow.ts`).
- Scheduled items go live within a minute of their time (the `cms.publish_scheduled` job; the website also
  checks when it renders). Times are entered in Bangladesh time.

## Versions and previews

- A version is saved every time a live version is replaced, before a restore, and when a block is edited.
  **History** lists them; **Restore** turns one into a new draft (the current draft is saved first).
- **Preview** opens the saved draft on the website through a signed link that expires after 30 minutes
  (`CMS_PREVIEW_SECRET`, same value in both apps). Preview pages are never indexed.

## Building pages

Pages are a list of sections. The section types, their fields, the server's cleaning rules and the website's
rendering all come from one registry: `packages/shared/src/cms.ts` (`SECTIONS`).

| Group | Sections |
|---|---|
| Page top | Hero (live platform snapshot, image or none), Page header |
| Text & layout | Feature grid, Mission & vision, Numbered list, Steps, Text (Markdown), Callout, Table, Call to action, Contact |
| Live platform content | Founders, Startups, Campus network, Programmes, Events, Awards, Award details, Opportunities, Stories, News, Impact figures, Regional network, Verification legend |
| Modules | Team, Partners, Testimonials, FAQ, Reusable block |
| Media | Image, Video (YouTube/Vimeo privacy-enhanced player), Document download, Photo gallery |
| Built-in | Directories, browsers and the contact form. Editors can move or hide them and add a notice, but can't add or remove them |

- **Bangla**: switch the editor to বাংলা to fill the Bangla text. Empty Bangla fields show the English text.
  The switch shows how many Bangla fields are missing.
- **Markdown** fields support headings, emphasis, lists, links and images from the Media library. Raw HTML is
  never rendered. Links may be http(s), mailto, tel or site-relative; images must come from the Media library.
- **Live sections** show real member records. They hide themselves when there's nothing to show.
- **SEO & sharing** per page: search title and description, share title, description and image, canonical
  address and "hide from search engines". A search-result preview is shown while editing.
- Custom pages live at `/p/<address>/`. Add them to the menus under **Menus**.

## Everything else

| Screen | Notes |
|---|---|
| News, Stories | Markdown articles with cover image, category, author, summary, featured flag and SEO. Same workflow. Member-submitted stories appear here once accepted from moderation |
| Review queue | Items in review, approved and scheduled, oldest first. The menu shows how many wait for review |
| Media library | JPEG/PNG/WebP up to 8 MB, PDF up to 8 MB, uploaded straight to private storage with signed URLs and checked byte-by-byte. Alt text is required for images. Replacing a file updates every page using it; a file in use can't be deleted |
| Menus | Header (items with children become dropdowns) and footer (top-level items are columns). One nesting level. Changes go live when saved, so they need the Publish permission |
| Announcements | The bar above the header, with optional start and end times. Can notify all active members once (sent by a background job) |
| Reusable blocks | One section used on many pages; editing it updates them all. Versioned. Can't be deleted while in use |
| Policies | Privacy, terms, safeguarding and others. Each publish creates a new numbered version effective that day. Pages say "draft for consultation" until a lawyer has reviewed the version |
| Collections | Programmes, FAQs (with categories), testimonials (need recorded consent before publishing), partners and team |
| Website settings | Name, tagline, header button, footer, contact details, social links, brand colour and typeface, search defaults, "hide the whole site from search engines" (staging), maintenance mode and the approval rule |

## How the website reads content

- Public reads go through `packages/core/src/services/content.ts`, which only ever returns live versions.
- Content is cached in each website process for up to `CONTENT_CACHE_MS` (60 s). Every CMS write bumps a
  `content_version` counter in the database, and the website checks it every 2 seconds, so changes made in the
  Admin Panel show on the website within seconds without the two apps talking to each other.
- If the database is unreachable, built-in pages fall back to the starting content in
  `packages/shared/src/cms-defaults.ts` and live sections stay empty. After a failed connection the server
  waits 10 seconds before trying again, so visitors aren't kept waiting on every request.
- The offline single-file demo uses the starting content and has no Admin Panel.

## Security notes

- All CMS input is cleaned on the server against the registry: unknown sections and fields are dropped, text is
  length-limited, links are restricted to safe schemes, built-in sections can't be injected or removed.
- Brand colour is validated as `#rrggbb` and the typeface comes from a fixed list before either is written into
  CSS. The theme style tag carries the per-request CSP nonce.
- Video embeds are limited to `youtube-nocookie.com` and `player.vimeo.com` (CSP `frame-src`).
- The Admin Panel sends `X-Robots-Tag: noindex`, `X-Frame-Options: DENY` and its own CSP.
- Every action is written to the audit log.

## Code map

| Path | What |
|---|---|
| `packages/shared/src/cms.ts`, `cms-defaults.ts` | Section registry, types, starting content |
| `packages/core/src/cms/` | Markdown renderer, input cleaning, workflow rules, preview signing |
| `packages/core/src/services/cms.ts` | Pages, articles, revisions, menus, blocks, review queue, settings |
| `packages/core/src/services/cms-modules.ts` | Media, collections, announcements, policies |
| `packages/core/src/services/content.ts` | Public, cached reads for the website |
| `apps/admin/src/app/api/v1/admin/cms/[...path]/route.ts` | The CMS API (one table of endpoints) |
| `apps/admin/src/components/cms/` | Editor screens |
| `apps/web/src/components/cms/` | Website renderer for sections, header/footer data, announcement bar |
