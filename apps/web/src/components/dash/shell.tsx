"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  LayoutDashboard, User, Building2, Users, Network, HeartHandshake, CalendarDays, Trophy, Sparkles, Bookmark, Bell, Settings, School, Lightbulb, Swords, BookOpen, Award,
  Inbox, CalendarCheck, Tags, Telescope, Store, FileBarChart, UserCog, ShieldCheck, ClipboardList, Gavel, Newspaper, BarChart3, History, Menu, X, Search, ChevronsUpDown, Check, LogOut, Lock, Map, Globe, RotateCcw, ExternalLink,
} from "lucide-react";
import { roleLabels, type Role } from "@ysb/shared";
import { cn } from "@/lib/cn";
import { actions, currentPersona, demoMode, isOffline, useDemo, useHydrated } from "@/lib/store";
import { Avatar, Badge, Button, ConfirmDialog, Dropdown, EmptyState, MenuItem, Skeleton } from "../ui/primitives";
import { Mark } from "../site/brand";
import { SearchDialog } from "../site/search";
import { LangToggle } from "../site/header";
import { adminUrl } from "@/lib/admin-url";
import { useTx } from "../site/providers";

type NavItem = { href: string; label: string; icon: React.ElementType; badge?: "notif" | "requests" | "incoming" };
type NavGroup = { title?: string; items: NavItem[] };

const common = { notif: { href: "/dashboard/notifications", label: "Notifications", icon: Bell, badge: "notif" as const }, settings: { href: "/dashboard/settings", label: "Settings", icon: Settings } };

const staffNav: NavGroup[] = [
  { items: [{ href: "/dashboard", label: "Overview", icon: LayoutDashboard }, { href: adminUrl("/"), label: "Admin Panel", icon: ExternalLink }] },
  { items: [common.notif, common.settings] },
];

export const navByRole: Record<Role, NavGroup[]> = {
  founder: [
    { items: [{ href: "/dashboard", label: "Overview", icon: LayoutDashboard }, { href: "/dashboard/profile", label: "My Profile", icon: User }] },
    { title: "Ventures", items: [{ href: "/dashboard/businesses", label: "My Businesses", icon: Building2 }, { href: "/dashboard/team", label: "Team Members", icon: Users }] },
    { title: "Ecosystem", items: [{ href: "/dashboard/network", label: "My Network", icon: Network, badge: "incoming" }, { href: "/dashboard/mentorship", label: "Mentorship", icon: HeartHandshake }, { href: "/dashboard/events", label: "Events", icon: CalendarDays }, { href: "/dashboard/awards", label: "Awards", icon: Trophy }, { href: "/dashboard/opportunities", label: "Opportunities", icon: Sparkles }, { href: "/dashboard/saved", label: "Saved Items", icon: Bookmark }] },
    { items: [common.notif, common.settings] },
  ],
  cofounder: [],
  student: [
    { items: [{ href: "/dashboard", label: "Overview", icon: LayoutDashboard }, { href: "/dashboard/profile", label: "Profile", icon: User }] },
    { title: "Campus", items: [{ href: "/dashboard/club", label: "Campus Club", icon: School }, { href: "/dashboard/ideas", label: "Startup Ideas", icon: Lightbulb }, { href: "/dashboard/competitions", label: "Competitions", icon: Swords }] },
    { title: "Grow", items: [{ href: "/dashboard/events", label: "Events", icon: CalendarDays }, { href: "/dashboard/learning", label: "Learning", icon: BookOpen }, { href: "/dashboard/certificates", label: "Certificates", icon: Award }, { href: "/dashboard/opportunities", label: "Opportunities", icon: Sparkles }, { href: "/dashboard/network", label: "Network", icon: Network }] },
    { items: [common.notif, common.settings] },
  ],
  ambassador: [
    { items: [{ href: "/dashboard", label: "Overview", icon: LayoutDashboard }, { href: "/dashboard/club", label: "Assigned Campus", icon: School }, { href: "/dashboard/club/members", label: "Student Registrations", icon: Users }, { href: "/dashboard/events", label: "Campus Events", icon: CalendarDays }, { href: "/dashboard/club/reports", label: "Campus Reports", icon: FileBarChart }] },
    { items: [common.notif, common.settings] },
  ],
  mentor: [
    { items: [{ href: "/dashboard", label: "Overview", icon: LayoutDashboard }, { href: "/dashboard/expertise", label: "Public Profile & Expertise", icon: Tags }] },
    { title: "Mentoring", items: [{ href: "/dashboard/requests", label: "Requests", icon: Inbox, badge: "requests" }, { href: "/dashboard/sessions", label: "Sessions", icon: CalendarCheck }, { href: "/dashboard/events", label: "Events", icon: CalendarDays }] },
    { items: [common.notif, common.settings] },
  ],
  investor: [
    { items: [{ href: "/dashboard", label: "Overview", icon: LayoutDashboard }, { href: "/dashboard/discover", label: "Discover Startups", icon: Telescope }, { href: "/dashboard/network", label: "Network", icon: Network }, { href: "/dashboard/events", label: "Events", icon: CalendarDays }, { href: "/dashboard/opportunities", label: "Opportunities", icon: Sparkles }] },
    { items: [common.notif, common.settings] },
  ],
  club_admin: [
    { items: [{ href: "/dashboard", label: "Club Overview", icon: LayoutDashboard }, { href: "/dashboard/club", label: "Institution Profile", icon: School }] },
    { title: "Club", items: [{ href: "/dashboard/club/members", label: "Members", icon: Users }, { href: "/dashboard/club/committee", label: "Executive Committee", icon: UserCog }, { href: "/dashboard/club/market", label: "Startup Market", icon: Store }, { href: "/dashboard/competitions", label: "Competitions", icon: Swords }, { href: "/dashboard/events", label: "Events", icon: CalendarDays }, { href: "/dashboard/club/reports", label: "Activity Reports", icon: FileBarChart }] },
    { items: [common.notif, common.settings] },
  ],
  faculty: [
    { items: [{ href: "/dashboard", label: "Overview", icon: LayoutDashboard }, { href: "/dashboard/club", label: "Assigned Club", icon: School }, { href: "/dashboard/club/members", label: "Members", icon: Users }, { href: "/dashboard/club/market", label: "Approvals · Market", icon: Store }, { href: "/dashboard/club/reports", label: "Activity Reports", icon: FileBarChart }] },
    { items: [common.notif, common.settings] },
  ],
  district_coord: [
    { items: [{ href: "/dashboard", label: "District Overview", icon: LayoutDashboard }, { href: "/dashboard/region/campuses", label: "Assigned Campuses", icon: School }, { href: "/dashboard/region/reports", label: "Reports", icon: FileBarChart }, { href: "/dashboard/events", label: "Events", icon: CalendarDays }] },
    { items: [common.notif, common.settings] },
  ],
  division_coord: [
    { items: [{ href: "/dashboard", label: "Division Overview", icon: LayoutDashboard }, { href: "/dashboard/region/campuses", label: "Districts & Campuses", icon: Map }, { href: "/dashboard/region/reports", label: "Report Review", icon: FileBarChart }, { href: "/dashboard/events", label: "Events", icon: CalendarDays }] },
    { items: [common.notif, common.settings] },
  ],
  // Staff work in the separate Admin Panel (admin.<domain>); their website dashboard links there.
  national_admin: staffNav,
  website_admin: staffNav,
  content_manager: staffNav,
  editor: staffNav,
  reviewer: staffNav,
  media_manager: staffNav,
};
navByRole.cofounder = navByRole.founder;

export function DashShell({ children, admin }: { children: ReactNode; admin?: boolean }) {
  const txFn = useTx();
  const hydrated = useHydrated();
  const router = useRouter();
  const path = usePathname();
  const s = useDemo((s) => ({ p: currentPersona(s), role: s.activeRole, unread: s.notifications.filter((n) => !n.read).length, requests: s.mentorship.filter((m) => m.mentorId === currentPersona(s)?.mentorId && m.status === "Pending").length, incoming: s.incoming.filter((i) => i.status === "pending").length }));
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (hydrated && !s.p) router.replace("/login");
    else if (hydrated && s.p && !s.p.onboarded) router.replace("/onboarding");
  }, [hydrated, s.p, router]);

  if (!hydrated || !s.p || !s.role || !s.p.onboarded)
    return (
      <div className="flex min-h-screen">
        <div className="hidden w-64 border-r border-ink-200 bg-white p-4 lg:block">
          <Skeleton className="h-8 w-40" />
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="mt-4 h-6" />
          ))}
        </div>
        <div className="flex-1 p-8">
          <Skeleton className="h-8 w-64" />
          <div className="mt-8 grid gap-4 md:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
        </div>
      </div>
    );

  const forbidden = false;
  const groups = navByRole[s.role];
  const badgeFor = (b?: NavItem["badge"]) => (b === "notif" ? s.unread : b === "requests" ? s.requests : b === "incoming" ? s.incoming : 0);
  const isActive = (href: string) => (href === "/dashboard" || href === "/admin" ? path === href || path === href + "/" : path.startsWith(href));
  const tx = txFn;

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2.5 border-b border-ink-200 px-5">
        <Link href="/" className="flex items-center gap-2.5">
          <Mark size={28} />
          <span className="text-sm font-semibold tracking-tight">YSB {admin ? "Admin" : "Workspace"}</span>
        </Link>
      </div>
      <RoleSwitcher />
      <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Dashboard">
        {groups.map((g, i) => (
          <div key={i} className="mt-4">
            {g.title && <p className="mb-1 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-ink-400">{tx(g.title)}</p>}
            {g.items.map((n) => {
              const b = badgeFor(n.badge);
              return (
                <Link key={n.href} href={n.href} className={cn("flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition", isActive(n.href) ? "bg-brand-50 font-medium text-brand-800" : "text-ink-700 hover:bg-ink-100 hover:text-ink-900")}>
                  <n.icon className={cn("size-4", isActive(n.href) ? "text-brand-700" : "text-ink-400")} />
                  {tx(n.label)}
                  {b > 0 && <span className="ml-auto rounded-full bg-signal px-1.5 text-[11px] font-medium text-white tabular-nums">{b}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="border-t border-ink-200 p-3">
        <Link href="/" className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink-500 hover:bg-ink-100">
          <Globe className="size-4" /> Public website
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-ink-50 lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-ink-200 bg-white lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <div className="animate-fade absolute inset-0 bg-navy/40" onClick={() => setOpen(false)} />
          <aside className="animate-pop absolute inset-y-0 left-0 w-72 bg-white shadow-[var(--shadow-pop)]">
            <button className="absolute top-4 right-3 rounded-lg p-1.5 hover:bg-ink-100" onClick={() => setOpen(false)} aria-label="Close menu">
              <X className="size-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}
      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-ink-200 bg-white/90 px-4 backdrop-blur md:px-8">
        <button className="rounded-lg p-2 hover:bg-ink-100 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
          <Menu className="size-5" />
        </button>
        <button onClick={() => setSearch(true)} className="flex h-9 flex-1 items-center gap-2 rounded-lg border border-ink-200 bg-ink-50 px-3 text-sm text-ink-400 hover:border-ink-300 md:max-w-sm">
          <Search className="size-4" /> Search the ecosystem…
        </button>
        <div className="ml-auto flex items-center gap-1">
          {demoMode && (
            <Badge tone="amber" className="hidden md:inline-flex">
              Demo mode
            </Badge>
          )}
          <LangToggle className="hidden sm:inline-flex" />
          <Link href="/dashboard/notifications" className="relative rounded-lg p-2 text-ink-700 hover:bg-ink-100" aria-label={`Notifications (${s.unread} unread)`}>
            <Bell className="size-5" />
            {s.unread > 0 && <span className="absolute top-1 right-1 flex size-4 items-center justify-center rounded-full bg-signal text-[10px] font-semibold text-white">{s.unread}</span>}
          </Link>
          <Dropdown
            trigger={
              <button className="ml-1 rounded-full" aria-label="Account">
                <Avatar name={s.p.name} size={34} />
              </button>
            }
          >
            {(close) => (
              <>
                <div className="px-2.5 py-2">
                  <p className="text-sm font-medium">{s.p!.name}</p>
                  <p className="text-xs text-ink-500">{s.p!.email}</p>
                </div>
                <div className="my-1 h-px bg-ink-100" />
                <MenuItem href="/dashboard/settings" icon={Settings} onClick={close}>
                  Settings
                </MenuItem>
                {isOffline && (
                  <MenuItem
                    icon={RotateCcw}
                    onClick={() => {
                      close();
                      setResetOpen(true);
                    }}
                  >
                    Reset demo data
                  </MenuItem>
                )}
                <MenuItem
                  icon={LogOut}
                  onClick={async () => {
                    close();
                    await actions.logout();
                    router.push("/login");
                  }}
                >
                  Log out
                </MenuItem>
              </>
            )}
          </Dropdown>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-[1280px] px-4 py-8 md:px-8">
        {forbidden ? <EmptyState icon={Lock} title="You don't have access to the admin area" body="This area requires the National Admin role. Every admin request is also checked on the server." action={<Button href="/dashboard">Back to dashboard</Button>} /> : children}
      </main>
      <SearchDialog open={search} onClose={() => setSearch(false)} />
      <ConfirmDialog open={resetOpen} onClose={() => setResetOpen(false)} onConfirm={() => { actions.resetDemo(); router.replace("/login"); }} title="Reset demo data?" body="This clears every demo change saved in this browser and signs you out." confirmLabel="Reset" danger />
    </div>
  );
}

export function RoleSwitcher() {
  const tx = useTx();
  const router = useRouter();
  const s = useDemo((s) => ({ p: currentPersona(s), role: s.activeRole }));
  if (!s.p || !s.role) return null;
  return (
    <div className="px-3 pt-3">
      <Dropdown
        align="left"
        className="w-[232px]"
        trigger={
          <button className="flex w-full items-center gap-2.5 rounded-xl border border-ink-200 p-2 text-left hover:bg-ink-50">
            <Avatar name={s.p.name} size={34} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{s.p.name}</span>
              <span className="block truncate text-xs text-ink-500">{tx(roleLabels[s.role])}</span>
            </span>
            <ChevronsUpDown className="size-4 text-ink-400" />
          </button>
        }
      >
        {(close) => (
          <>
            <p className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-400">Switch role</p>
            {s.p!.roles.map((r) => (
              <MenuItem
                key={r}
                active={r === s.role}
                onClick={() => {
                  actions.switchRole(r);
                  close();
                  router.push("/dashboard");
                }}
              >
                {tx(roleLabels[r])}
                {r === s.role && <Check className="ml-auto size-4" />}
              </MenuItem>
            ))}
            {demoMode && (
              <>
                <div className="my-1 h-px bg-ink-100" />
                <MenuItem href="/login" icon={Users} onClick={close}>
                  Switch demo account
                </MenuItem>
              </>
            )}
          </>
        )}
      </Dropdown>
    </div>
  );
}

export function PageHeader({ title, description, actions: act, eyebrow }: { title: string; description?: string; actions?: ReactNode; eyebrow?: string }) {
  const tx = useTx();
  return (
    <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
        <h1 className="text-2xl font-semibold tracking-[-0.02em] md:text-[28px]">{tx(title)}</h1>
        {description && <p className="mt-1 text-ink-500">{description}</p>}
      </div>
      {act && <div className="flex flex-wrap gap-2">{act}</div>}
    </div>
  );
}

/** Client-side role gate (convenience only). Every API request is authorised on the server. */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const s = useDemo((s) => ({ role: s.activeRole, p: currentPersona(s) }));
  if (!s.role) return null;
  if (!roles.includes(s.role))
    return (
      <EmptyState
        icon={Lock}
        title={`Not available for ${roleLabels[s.role]}`}
        body={`This page is for ${roles.map((r) => roleLabels[r]).join(", ")}. ${s.p?.roles.some((r) => roles.includes(r)) ? "Switch role from the sidebar to open it." : demoMode ? "Switch to a demo account with that role." : "Ask a YSB admin if you need this role."}`}
        action={<Button href="/dashboard">Back to overview</Button>}
      />
    );
  return <>{children}</>;
}
