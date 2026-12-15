"use client";
import { createContext, useContext, type ReactNode } from "react";
import { WEBSITE_DEFAULTS, defaultFooter, defaultHeader, type SiteChrome } from "@ysb/shared";
import { useDemo } from "@/lib/store";

/** Bilingual CMS text: shows the Bangla version when the visitor has switched to Bangla and one exists. */
export function L({ en, bn }: { en?: string; bn?: string }) {
  const lang = useDemo((s) => s.lang);
  return <>{lang === "bn" && bn ? bn : (en ?? "")}</>;
}

/** Same for pre-rendered Markdown HTML (rendered on the server with raw HTML disabled). */
export function LHtml({ en, bn, className }: { en: string; bn?: string; className?: string }) {
  const lang = useDemo((s) => s.lang);
  return <div className={className} dangerouslySetInnerHTML={{ __html: lang === "bn" && bn ? bn : en }} />;
}

const ChromeCtx = createContext<SiteChrome>({ settings: WEBSITE_DEFAULTS, header: defaultHeader(), footer: defaultFooter(), announcement: null });

/** Website settings, menus and the announcement bar, loaded once on the server by the root layout. */
export function ChromeProvider({ chrome, children }: { chrome: SiteChrome; children: ReactNode }) {
  return <ChromeCtx.Provider value={chrome}>{children}</ChromeCtx.Provider>;
}
export const useChrome = () => useContext(ChromeCtx);
