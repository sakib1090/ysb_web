/**
 * Single-file app shell: builds a route table from the same Next.js `app/` folder
 * (pages, route groups, [params], layouts) and renders it client-side.
 */
import { Component, Suspense, use, useEffect, useMemo, useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import { getUrl, subscribe, takeAnchor } from "./shims/router-core";
import { Toaster } from "@/components/ui/toaster";
import { LangSync } from "@/components/site/providers";
import NotFound from "@/app/not-found";
import PublicLayout from "@/app/(public)/layout";
import AuthLayout from "@/app/(auth)/layout";
import DashboardLayout from "@/app/dashboard/layout";

type PageModule = {
  default: ComponentType<{ params: Promise<Record<string, string>> }>;
  generateStaticParams?: () => Record<string, string>[];
  generateMetadata?: (a: { params: Promise<Record<string, string>> }) => Promise<{ title?: unknown }>;
  metadata?: { title?: unknown };
};
type Route = { pattern: string[]; layout: ComponentType<{ children: ReactNode }> | null; mod: PageModule; file: string };

const modules = import.meta.glob<PageModule>("../src/app/**/page.tsx", { eager: true });
const layoutFor = (segs: string[]) =>
  segs[0] === "(public)" ? PublicLayout : segs[0] === "(auth)" ? AuthLayout : segs[0] === "dashboard" ? DashboardLayout : null;

const routes: Route[] = Object.entries(modules)
  .map(([file, mod]) => {
    const segs = file.replace(/^.*\/src\/app\//, "").replace(/\/?page\.tsx$/, "").split("/").filter(Boolean);
    return { file, mod, layout: layoutFor(segs), pattern: segs.filter((s) => !/^\(.*\)$/.test(s)) };
  })
  // static segments win over [params]
  .sort((a, b) => a.pattern.filter((s) => s.startsWith("[")).length - b.pattern.filter((s) => s.startsWith("[")).length);

function match(path: string) {
  const parts = path.split("/").filter(Boolean);
  for (const r of routes) {
    if (r.pattern.length !== parts.length) continue;
    const params: Record<string, string> = {};
    if (r.pattern.every((seg, i) => (seg.startsWith("[") ? ((params[seg.slice(1, -1)] = decodeURIComponent(parts[i])), true) : seg === parts[i]))) {
      if (r.mod.generateStaticParams) {
        const ok = r.mod.generateStaticParams().some((p) => Object.entries(params).every(([k, v]) => p[k] === v));
        if (!ok) return null;
      }
      return { route: r, params };
    }
  }
  return null;
}

const SITE = "Youth Startup Bangladesh";
function titleOf(t: unknown): string | undefined {
  if (typeof t === "string") return t;
  if (t && typeof t === "object" && "default" in t) return String((t as { default: string }).default);
  return undefined;
}

/** Renders async (server-style) pages on the client via React 19 `use`. */
function AsyncPage({ Page, params, path }: { Page: PageModule["default"]; params: Record<string, string>; path: string }) {
  const el = useMemo(() => (Page as unknown as (p: unknown) => Promise<ReactNode>)({ params: Promise.resolve(params) }), [Page, path]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>{use(el)}</>;
}

class Boundary extends Component<{ children: ReactNode; resetKey: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }
  render() {
    if (this.state.error) return this.state.error.message === "NEXT_NOT_FOUND" ? <NotFound /> : (
      <div className="p-10 text-center text-sm text-ink-500">Something went wrong on this page. <a className="text-brand-700 underline" href="#/">Go home</a></div>
    );
    return this.props.children;
  }
}

export function App() {
  const url = useSyncExternalStore(subscribe, getUrl, getUrl);
  const path = url.split("?")[0];
  const m = useMemo(() => match(path), [path]);

  useEffect(() => {
    const anchor = takeAnchor();
    if (anchor) setTimeout(() => document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth" }), 60);
    if (!m) return void (document.title = `Page not found · ${SITE}`);
    const set = (t?: string) => (document.title = t ? `${t} · ${SITE}` : `${SITE} — Where Young Ideas Become Ventures`);
    if (m.route.mod.generateMetadata) m.route.mod.generateMetadata({ params: Promise.resolve(m.params) }).then((md) => set(titleOf(md.title))).catch(() => set());
    else set(titleOf(m.route.mod.metadata?.title));
  }, [url, m]);

  let content: ReactNode = <NotFound />;
  if (m) {
    const Page = m.route.mod.default;
    const isAsync = Page.constructor.name === "AsyncFunction";
    const page = isAsync ? <AsyncPage key={path} Page={Page} params={m.params} path={path} /> : <Page params={Promise.resolve(m.params)} />;
    const L = m.route.layout;
    content = L ? <L>{page}</L> : page;
  }
  return (
    <>
      <LangSync />
      <Boundary resetKey={url}>
        <Suspense fallback={<div className="min-h-screen" />}>{content}</Suspense>
      </Boundary>
      <Toaster />
    </>
  );
}
