# YSB design system

A live reference is at **`/design-system`** in the web app. Tokens live in `packages/shared/src/tokens.ts` and are mirrored in `apps/web/src/app/globals.css` (`@theme`).

## Identity
YSB borrows the *patterns* that work from LinkedIn (profile structure), Y Combinator (directory density), Notion and Linear (calm workspace, keyboard search) and GEN or Startup Grind (programme framing). It copies none of their visuals. Its own identity comes from:
- **Editorial institution layout:** numbered sections (`01 — The ecosystem`), eyebrow labels, thin rules and generous whitespace.
- **The delta motif:** thin river lines (Bangladesh is a river delta) on covers and dark bands. It never appears behind data.
- **Restrained accent:** green carries the brand. The flag's red disc appears only as a small signal: the logo sun, event dates and unread dots.
- **The mark:** a sprouting "Y" with a rising red sun.

## Tokens
| Token | Value |
|---|---|
| Primary green | `#15803D` (brand-600) |
| Deep green | `#14532D` (brand-800) |
| Light green | `#F0FDF4` (brand-50) |
| Dark navy / text | `#101828` |
| Text secondary | `#64748B` |
| Border | `#E2E8F0` |
| Background | `#F8FAFC` |
| Success / Warning / Error | `#16A34A` / `#F59E0B` / `#DC2626` |
| Signal (flag red, sparing) | `#E0322F` |
| Radius | cards 14px, inputs/buttons 10–12px, pills 999 |
| Type | Inter (EN), Hind Siliguri (BN); display 56/60, h1 40/46, h2 30/36, body 16/26 |
| Breakpoints | 640 · 768 · 1024 · 1280 · 1440 |

## Components (`apps/web/src/components/ui`)
Button (7 variants, 4 sizes), Badge (7 tones), Card, CardHeader, Input, Textarea, Select, Field (label, hint, error), Switch, Checkbox, Avatar, Logo, Tabs, Segmented, Modal (focus, Escape, bottom sheet on mobile), ConfirmDialog, Dropdown and MenuItem, Pagination, Stat, Table, Progress, Skeleton, Alert, EmptyState, Toaster.
Domain components: VerificationBadge, StageBadge, Cover, FounderCard, BusinessCard, MentorCard, EventCard, OpportunityCard, StoryCard, SectionHeader, ConnectButton.
Charts: BarChart and LineChart (Recharts), plus HBarList and StackBar (accessible HTML rows). They use one hue for magnitude, direct labels and hover tooltips. Part-to-whole is shown as a stacked bar, never a pie.

Mobile equivalents live in `apps/mobile/src/components/ui.tsx` (T, Screen, Card, Button, Badge, Avatar, Logo, Input, Chip, SectionHeader, Empty, Mark, Cover).

## Accessibility
Includes a skip link, visible focus rings, `aria-invalid` with inline error text, `role="switch"` and `role="tab"`, labelled icon buttons, `aria-live` result counts, `prefers-reduced-motion` support, and AA contrast for text on brand colours.


## Motion

Motion explains what changed; it never decorates. Tokens live in `apps/web/src/app/globals.css` (`@theme`) and the components in `apps/web/src/components/ui/motion.tsx`.

| Token | Value | Use |
|---|---|---|
| `--ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | Everything that enters or moves |
| `--ease-exit` | `cubic-bezier(0.4, 0, 1, 1)` | Things leaving |
| `--duration-fast` | 150 ms | Buttons, toggles, checks, errors |
| `--duration-base` | 220 ms | Panels, form steps, toasts |
| `--duration-slow` | 320 ms | Scroll reveals |

| Pattern | Class / component | Where |
|---|---|---|
| Page change | `animate-page` (6 px rise + fade, 200 ms) via `template.tsx` | Public site, dashboard, admin |
| Something appears in place | `animate-rise` | Form steps, the 2FA gate, deletion notice |
| List items arrive | `stagger` on the grid (40 ms steps, max 280 ms) | Directories after filtering |
| Scroll reveal | `<Reveal>` | Home page sections below the fold, once |
| Counting figures | `<CountUp>` | Impact figures, once, when visible |
| Success | `<SuccessCheck>` (tick draws in 360 ms) | After enabling 2FA; reuse after submissions |
| Loading | `Skeleton` shimmer | Every data panel |

Rules: animate only `transform` and `opacity`; nothing loops except loading shimmer; never above 400 ms; everything is disabled under `prefers-reduced-motion` (global rule), and content is visible without JavaScript.
