"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Search, Menu, X, ChevronDown, Languages, LayoutDashboard, LogOut, User, Bell } from "lucide-react";
import { roleLabels } from "@ysb/shared";
import { cn } from "@/lib/cn";
import { actions, currentPersona, demoMode, useDemo } from "@/lib/store";
import { Avatar, Button, Dropdown, MenuItem } from "../ui/primitives";
import { Wordmark } from "./brand";
import { SearchDialog } from "./search";
import { useT } from "./providers";
import { WEBSITE_DEFAULTS } from "@ysb/shared";
import { L, useChrome } from "../cms/l";

/** Menu items from the CMS (Admin Panel → Website content → Navigation). Items with children become dropdowns. */
function useMenu() {
  const { header } = useChrome();
  const top = header.filter((i) => !i.parentId);
  const kids = (id: string) => header.filter((i) => i.parentId === id);
  return { top, kids };
}

export function LangToggle({ className }: { className?: string }) {
  const lang = useDemo((s) => s.lang);
  const { settings } = useChrome();
  if (!settings.languageSwitch) return null;
  return (
    <button
      type="button"
      onClick={() => actions.setLang(lang === "en" ? "bn" : "en")}
      className={cn("inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm text-ink-700 hover:bg-ink-100", className)}
      aria-label="Switch language"
    >
      <Languages className="size-4" />
      <span className={lang === "en" ? "font-bn" : ""}>{lang === "en" ? "বাংলা" : "English"}</span>
    </button>
  );
}

export function UserMenu() {
  const router = useRouter();
  const s = useDemo((s) => ({ p: currentPersona(s), role: s.activeRole, unread: s.notifications.filter((n) => !n.read).length }));
  if (!s.p) return null;
  return (
    <Dropdown
      trigger={
        <button className="flex items-center gap-2 rounded-full p-0.5 pr-2 hover:bg-ink-100" aria-label="Account menu">
          <span className="relative">
            <Avatar name={s.p.name} size={32} />
            {s.unread > 0 && <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full border-2 border-white bg-signal" />}
          </span>
          <ChevronDown className="size-4 text-ink-500" />
        </button>
      }
    >
      {(close) => (
        <>
          <div className="px-2.5 py-2">
            <p className="text-sm font-medium">{s.p!.name}</p>
            <p className="text-xs text-ink-500">{s.role ? roleLabels[s.role] : ""}{demoMode ? " · demo account" : ""}</p>
          </div>
          <div className="my-1 h-px bg-ink-100" />
          <MenuItem href="/dashboard" icon={LayoutDashboard} onClick={close}>
            Dashboard
          </MenuItem>
          <MenuItem href="/dashboard/notifications" icon={Bell} onClick={close}>
            Notifications {s.unread > 0 && <span className="ml-auto rounded-full bg-signal px-1.5 text-[11px] text-white">{s.unread}</span>}
          </MenuItem>
          {s.p!.founderId && (
            <MenuItem href="/dashboard/profile" icon={User} onClick={close}>
              My profile
            </MenuItem>
          )}
          <div className="my-1 h-px bg-ink-100" />
          <MenuItem
            icon={LogOut}
            onClick={async () => {
              close();
              await actions.logout();
              router.push("/");
            }}
          >
            Log out
          </MenuItem>
        </>
      )}
    </Dropdown>
  );
}

export function SiteHeader() {
  const t = useT();
  const menu = useMenu();
  const { settings } = useChrome();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const loggedIn = useDemo((s) => !!s.personaId);

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch(true);
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const isActive = (href: string) => path === href || path.startsWith(href + "/");

  return (
    <>
      <header className={cn("sticky top-0 z-50 border-b bg-white/90 backdrop-blur-md transition", scrolled ? "border-ink-200" : "border-transparent")}>
        <div className="container-page flex h-16 items-center gap-4 2xl:gap-6">
          <Wordmark compact className="shrink-0" />
          <nav aria-label="Main" className="hidden flex-1 items-center gap-0.5 xl:flex">
            {menu.top.map((n) => {
              const children = menu.kids(n.id);
              if (!children.length)
                return (
                  <Link key={n.id} href={n.href} className={cn("whitespace-nowrap rounded-lg px-2.5 py-2 text-sm transition", isActive(n.href) ? "font-medium text-ink-900" : "text-ink-500 hover:text-ink-900")}>
                    <L en={n.label} bn={n.label_bn} />
                  </Link>
                );
              return (
                <Dropdown
                  key={n.id}
                  align="left"
                  className="w-72"
                  trigger={
                    <button className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-ink-500 hover:text-ink-900">
                      <L en={n.label} bn={n.label_bn} /> <ChevronDown className="size-3.5" />
                    </button>
                  }
                >
                  {(close) =>
                    children.map((m) => (
                      <Link key={m.id} href={m.href} onClick={close} className="block rounded-lg px-3 py-2 hover:bg-ink-100">
                        <span className="block text-sm font-medium text-ink-900">
                          <L en={m.label} bn={m.label_bn} />
                        </span>
                        {m.description && (
                          <span className="block text-xs text-ink-500">
                            <L en={m.description} bn={m.description_bn} />
                          </span>
                        )}
                      </Link>
                    ))
                  }
                </Dropdown>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-1.5">
            <button onClick={() => setSearch(true)} className="hidden h-9 w-52 items-center gap-2 rounded-lg border border-ink-200 bg-ink-50 px-3 text-sm text-ink-400 hover:border-ink-300 md:flex xl:hidden 2xl:flex 2xl:w-48" aria-label="Open search">
              <Search className="size-4" /> Search
              <kbd className="ml-auto rounded border border-ink-200 bg-white px-1 text-[10px]">⌘K</kbd>
            </button>
            <button onClick={() => setSearch(true)} className="rounded-lg p-2 text-ink-700 hover:bg-ink-100 md:hidden xl:block 2xl:hidden" aria-label="Search">
              <Search className="size-5" />
            </button>
            <LangToggle className="hidden sm:inline-flex" />
            {loggedIn ? (
              <>
                <Button href="/dashboard" variant="outline" size="sm" className="hidden sm:inline-flex">
                  {t("nav.dashboard")}
                </Button>
                <UserMenu />
              </>
            ) : (
              <>
                <Button href="/login" variant="ghost" size="sm" className="hidden sm:inline-flex">
                  {t("nav.login")}
                </Button>
                <Button href={settings.headerCtaHref} size="sm" className="hidden sm:inline-flex">
                  {settings.headerCtaLabel === WEBSITE_DEFAULTS.headerCtaLabel ? t("nav.join") : settings.headerCtaLabel}
                </Button>
              </>
            )}
            <button onClick={() => setOpen((o) => !o)} className="rounded-lg p-2 text-ink-700 hover:bg-ink-100 xl:hidden" aria-label="Menu" aria-expanded={open}>
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>
        {open && (
          <div className="animate-fade max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-ink-200 bg-white xl:hidden">
            <nav className="container-page grid gap-1 py-4 sm:grid-cols-2" aria-label="Mobile">
              {menu.top.flatMap((n) => (menu.kids(n.id).length ? menu.kids(n.id) : [n])).map((n) => (
                <Link key={n.id} href={n.href} className={cn("rounded-lg px-3 py-2.5 text-[15px]", isActive(n.href) ? "bg-brand-50 font-medium text-brand-800" : "text-ink-700 hover:bg-ink-100")}>
                  <L en={n.label} bn={n.label_bn} />
                </Link>
              ))}
            </nav>
            <div className="container-page flex flex-wrap items-center gap-2 border-t border-ink-100 py-4">
              <LangToggle />
              {loggedIn ? (
                <Button href="/dashboard" className="ml-auto">
                  {t("nav.dashboard")}
                </Button>
              ) : (
                <>
                  <Button href="/login" variant="outline" className="ml-auto">
                    {t("nav.login")}
                  </Button>
                  <Button href={settings.headerCtaHref}>{settings.headerCtaLabel === WEBSITE_DEFAULTS.headerCtaLabel ? t("nav.join") : settings.headerCtaLabel}</Button>
                </>
              )}
            </div>
          </div>
        )}
      </header>
      <SearchDialog open={search} onClose={() => setSearch(false)} />
    </>
  );
}
