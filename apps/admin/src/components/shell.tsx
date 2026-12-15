"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  LayoutDashboard, FileText, Newspaper, BookOpenText, ClipboardCheck, Images, Menu as MenuIcon, Megaphone, HelpCircle, Quote, Handshake, Users, Rocket, Blocks, Scale,
  Globe, SlidersHorizontal, BarChart3, UserCog, ShieldCheck, School, CalendarDays, Trophy, Gavel, HeartHandshake, FileBarChart, History, KeyRound, LogOut, X, ExternalLink, ChevronsUpDown,
} from "lucide-react";
import { roleLabels } from "@ysb/shared";
import { cn } from "@/lib/cn";
import { api, setSignedOutHandler } from "@/lib/api";
import { useApi } from "@/lib/admin-api";
import { useCan, useSession } from "@/lib/session";
import { Avatar, Badge, Dropdown, MenuItem } from "@ysb/ui/primitives";
import { Mark } from "./brand";

type Item = { href: string; label: string; icon: React.ElementType; perm: string | string[]; badge?: "review" };
type Group = { title?: string; items: Item[] };

export const WEB_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** Every item names the permission its API needs; the menu hides what a role can't open. */
const NAV: Group[] = [
  { items: [{ href: "/", label: "Home", icon: LayoutDashboard, perm: [] }] },
  {
    title: "Website content",
    items: [
      { href: "/content/pages", label: "Pages", icon: FileText, perm: "content.view" },
      { href: "/content/news", label: "News", icon: Newspaper, perm: "content.view" },
      { href: "/content/stories", label: "Stories", icon: BookOpenText, perm: "content.view" },
      { href: "/content/review", label: "Review queue", icon: ClipboardCheck, perm: "content.view", badge: "review" },
      { href: "/content/media", label: "Media library", icon: Images, perm: "content.view" },
    ],
  },
  {
    title: "Site structure",
    items: [
      { href: "/content/navigation", label: "Menus", icon: MenuIcon, perm: "content.view" },
      { href: "/content/announcements", label: "Announcements", icon: Megaphone, perm: "content.view" },
      { href: "/content/blocks", label: "Reusable blocks", icon: Blocks, perm: "content.view" },
      { href: "/content/policies", label: "Policies", icon: Scale, perm: "content.view" },
    ],
  },
  {
    title: "Collections",
    items: [
      { href: "/content/modules/programmes", label: "Programmes", icon: Rocket, perm: "content.view" },
      { href: "/content/modules/faqs", label: "FAQs", icon: HelpCircle, perm: "content.view" },
      { href: "/content/modules/testimonials", label: "Testimonials", icon: Quote, perm: "content.view" },
      { href: "/content/modules/partners", label: "Partners", icon: Handshake, perm: "content.view" },
      { href: "/content/modules/team", label: "Team", icon: Users, perm: "content.view" },
    ],
  },
  {
    title: "Platform",
    items: [
      { href: "/platform", label: "Platform overview", icon: BarChart3, perm: "audit.view" },
      { href: "/users", label: "Users & roles", icon: UserCog, perm: "users.manage" },
      { href: "/verification", label: "Verification", icon: ShieldCheck, perm: "verification.decide" },
      { href: "/campus", label: "Campus", icon: School, perm: "campus.applications.review" },
      { href: "/events", label: "Events", icon: CalendarDays, perm: "events.manage" },
      { href: "/awards", label: "Awards", icon: Trophy, perm: "awards.manage" },
      { href: "/jury", label: "Jury", icon: Gavel, perm: "awards.manage" },
      { href: "/mentors", label: "Mentors", icon: HeartHandshake, perm: "users.manage" },
      { href: "/analytics", label: "Analytics", icon: BarChart3, perm: "analytics.view" },
      { href: "/reports", label: "Reports", icon: FileBarChart, perm: "reports.export" },
      { href: "/audit", label: "Audit log", icon: History, perm: "audit.view" },
    ],
  },
  {
    title: "Settings",
    items: [
      { href: "/settings/website", label: "Website", icon: Globe, perm: "settings.website" },
      { href: "/settings/platform", label: "Platform", icon: SlidersHorizontal, perm: "settings.manage" },
      { href: "/account", label: "Your security", icon: KeyRound, perm: [] },
    ],
  },
];

function useNav() {
  const can = useCan();
  return NAV.map((g) => ({ ...g, items: g.items.filter((i) => (Array.isArray(i.perm) ? !i.perm.length || i.perm.some(can) : can(i.perm))) })).filter((g) => g.items.length);
}

export function AdminShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const me = useSession();
  const can = useCan();
  const nav = useNav();
  const [open, setOpen] = useState(false);
  const review = useApi<{ count: number }>(can("content.view") ? "/admin/cms/review-count" : null);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    setSignedOutHandler(() => router.replace(`/login/?next=${encodeURIComponent(location.pathname)}`));
    return () => setSignedOutHandler(null);
  }, [router]);
  useEffect(() => {
    const t = setInterval(() => void review.reload(), 60_000);
    return () => clearInterval(t);
  }, [review.reload]);

  const active = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href.endsWith("/") ? href : href + "/"));
  const signOut = async () => {
    await api("POST", "/auth/logout").catch(() => undefined);
    router.replace("/login/");
  };

  const sidebar = (
    <nav aria-label="Admin" className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2.5 px-5">
        <Mark size={26} />
        <div className="leading-tight">
          <p className="text-sm font-semibold tracking-tight">YSB Admin</p>
          <p className="text-[11px] text-ink-500">Website & platform</p>
        </div>
      </div>
      <div className="flex-1 space-y-5 overflow-y-auto px-3 pb-6 pt-2">
        {nav.map((g, gi) => (
          <div key={gi}>
            {g.title && <p className="mb-1 px-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-400">{g.title}</p>}
            <ul className="space-y-px">
              {g.items.map((i) => (
                <li key={i.href}>
                  <Link
                    href={i.href}
                    aria-current={active(i.href) ? "page" : undefined}
                    className={cn(
                      "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[13.5px] transition-colors",
                      active(i.href) ? "bg-white font-medium text-ink-900 shadow-[0_1px_2px_rgba(15,23,42,.06)] ring-1 ring-ink-200/80" : "text-ink-600 hover:bg-ink-100/70 hover:text-ink-900",
                    )}
                  >
                    {active(i.href) && <span className="absolute inset-y-2 -left-3 w-[3px] rounded-r bg-brand-600" />}
                    <i.icon className={cn("size-4 shrink-0", active(i.href) ? "text-brand-700" : "text-ink-400 group-hover:text-ink-600")} />
                    <span className="flex-1 truncate">{i.label}</span>
                    {i.badge === "review" && !!review.data?.count && <span className="rounded-full bg-amber-100 px-1.5 text-[11px] font-semibold tabular-nums text-amber-800">{review.data.count}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-ink-200/80 p-3">
        <Dropdown
          align="left"
          className="bottom-full mb-2 w-64"
          trigger={
            <button className="flex w-full items-center gap-2.5 rounded-lg p-2 text-left hover:bg-ink-100/70">
              <Avatar name={me.name} size={32} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{me.name}</span>
                <span className="block truncate text-xs text-ink-500">{me.roles.filter((r) => r in roleLabels).map((r) => roleLabels[r]).slice(0, 2).join(", ")}</span>
              </span>
              <ChevronsUpDown className="size-4 text-ink-400" />
            </button>
          }
        >
          {(close) => (
            <>
              <p className="truncate px-3 pb-2 pt-1 text-xs text-ink-500">{me.email}</p>
              <MenuItem icon={KeyRound} onClick={() => (close(), router.push("/account/"))}>Your security</MenuItem>
              <MenuItem icon={ExternalLink} onClick={() => (close(), window.open(WEB_URL, "_blank", "noopener"))}>Open the website</MenuItem>
              <MenuItem icon={LogOut} onClick={() => (close(), void signOut())}>Sign out</MenuItem>
            </>
          )}
        </Dropdown>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen bg-ink-50/60">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] border-r border-ink-200/80 bg-ink-50 lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button className="absolute inset-0 bg-ink-900/30 animate-fade" aria-label="Close menu" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[272px] bg-ink-50 shadow-xl animate-slide-in">{sidebar}</aside>
        </div>
      )}
      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-ink-200/80 bg-white/85 px-4 backdrop-blur lg:hidden">
          <button onClick={() => setOpen(true)} className="rounded-lg p-1.5 hover:bg-ink-100" aria-label="Open menu">
            {open ? <X className="size-5" /> : <MenuIcon className="size-5" />}
          </button>
          <Mark size={22} />
          <span className="text-sm font-semibold">YSB Admin</span>
        </header>
        <main id="main" className="mx-auto w-full max-w-[1240px] px-4 py-7 sm:px-6 lg:px-10 lg:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}

export function PageHeader({ title, description, actions, eyebrow, back }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; eyebrow?: string; back?: { href: string; label: string } }) {
  return (
    <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className="mb-2 inline-flex items-center gap-1 text-sm text-ink-500 hover:text-ink-900">
            ← {back.label}
          </Link>
        )}
        {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
        <h1 className="text-2xl font-semibold tracking-[-0.02em] md:text-[28px]">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-ink-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export const RoleBadge = ({ role }: { role: keyof typeof roleLabels }) => <Badge tone="outline">{roleLabels[role]}</Badge>;
