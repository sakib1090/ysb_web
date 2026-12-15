"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, FilePlus2, FileText, Lock, MoreHorizontal, Plus, Search, Trash2, LayoutTemplate } from "lucide-react";
import { SECTIONS, sectionDef, type Section, type Seo, type Workflow } from "@ysb/shared";
import { Alert, Badge, Button, Card, ConfirmDialog, Dropdown, EmptyState, Field, Input, MenuItem, Modal, Skeleton, Switch, Tabs, Textarea } from "@ysb/ui/primitives";
import { cn } from "@/lib/cn";
import { api, ApiClientError } from "@/lib/api";
import { useApi } from "@/lib/admin-api";
import { useCan } from "@/lib/session";
import { toast } from "@/lib/store";
import { PageHeader, WEB_URL } from "../shell";
import { WorkflowBadge } from "../badges";
import { FieldsForm, LangSwitch, missingBangla, type Lang } from "./fields";
import { MediaField } from "./media";
import { PreviewButton, RevisionsButton, WorkflowPanel, dhaka, type WfInfo } from "./workflow";
import { useUnsavedGuard } from "./guard";

type PageRow = { id: string; slug: string; path: string; title: string; system: boolean; template: string; workflow: Workflow; live: boolean; pendingChanges: boolean; scheduledAt: string | null; updatedAt: string; updatedBy: string };
type Content = { title: string; sections: Section[]; seo: Seo };
type PageEdit = PageRow & WfInfo & { content: Content; liveContent: Content | null; reviewRequestedBy: string | null; version: number };

const TEMPLATES = [
  ["blank", "Blank", "Start with an empty page."],
  ["information", "Information page", "Header, text and a call to action."],
  ["programme", "Programme page", "Header, highlights, steps, FAQ and a call to action."],
  ["campaign", "Campaign page", "Hero, highlights, image and a call to action."],
] as const;

const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 80);
const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

function CreatePage({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [touched, setTouched] = useState(false);
  const [template, setTemplate] = useState<(typeof TEMPLATES)[number][0]>("information");
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const s = touched ? slug : slugify(title);
  const create = async () => {
    setBusy(true);
    setErr({});
    try {
      const r = await api<{ id: string }>("POST", "/admin/cms/pages", { title: title.trim(), slug: s, template });
      toast("Page created", "Add sections, then submit it for review.");
      router.push(`/content/pages/${r.id}/`);
    } catch (e) {
      if (e instanceof ApiClientError) setErr(e.fields ?? { _: e.message });
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="Create a page" description="New pages live under /p/ on the website. Nothing is public until it's published." size="lg" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button onClick={() => void create()} disabled={busy || title.trim().length < 2 || !s}>Create page</Button></>}>
      <div className="space-y-4">
        {err._ && <Alert tone="error">{err._}</Alert>}
        <Field label="Page title" required error={err.title}><Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} autoFocus /></Field>
        <Field label="Address" hint={`${WEB_URL.replace(/^https?:\/\//, "")}/p/${s || "…"}/`} error={err.slug}>
          <Input value={s} onChange={(e) => (setTouched(true), setSlug(slugify(e.target.value)))} maxLength={80} />
        </Field>
        <div>
          <p className="mb-2 text-sm font-medium text-ink-700">Start from</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {TEMPLATES.map(([v, l, d]) => (
              <button key={v} type="button" onClick={() => setTemplate(v)} className={cn("rounded-xl border p-3 text-left transition", template === v ? "border-brand-500 bg-brand-50/50 ring-2 ring-brand-100" : "border-ink-200 hover:border-ink-300")}>
                <p className="flex items-center gap-2 text-sm font-medium"><LayoutTemplate className="size-4 text-ink-400" /> {l}</p>
                <p className="mt-0.5 text-xs text-ink-500">{d}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function PagesList() {
  const can = useCan();
  const router = useRouter();
  const list = useApi<PageRow[]>("/admin/cms/pages");
  const [tab, setTab] = useState<"all" | "built-in" | "custom" | "attention">("all");
  const [q, setQ] = useState("");
  const [create, setCreate] = useState(false);
  const [del, setDel] = useState<PageRow | null>(null);
  const rows = useMemo(() => {
    const all = list.data ?? [];
    return all
      .filter((p) => (tab === "built-in" ? p.system : tab === "custom" ? !p.system : tab === "attention" ? ["in_review", "approved", "scheduled"].includes(p.workflow) || (p.pendingChanges && p.workflow === "draft") : true))
      .filter((p) => !q || `${p.title} ${p.path}`.toLowerCase().includes(q.toLowerCase()));
  }, [list.data, tab, q]);
  const duplicate = async (p: PageRow) => {
    try {
      const r = await api<{ id: string }>("POST", `/admin/cms/pages/${p.id}/duplicate`);
      toast("Copy created");
      router.push(`/content/pages/${r.id}/`);
    } catch (e) {
      toast("Couldn't duplicate", e instanceof Error ? e.message : undefined, "error");
    }
  };
  const remove = async () => {
    if (!del) return;
    try {
      await api("DELETE", `/admin/cms/pages/${del.id}`);
      toast("Page deleted");
      void list.reload();
    } catch (e) {
      toast("Couldn't delete", e instanceof Error ? e.message : undefined, "error");
    }
  };
  const counts = { all: list.data?.length, "built-in": list.data?.filter((p) => p.system).length, custom: list.data?.filter((p) => !p.system).length };
  return (
    <>
      <PageHeader title="Pages" description="Every page on the website, built from sections. Edits stay in draft until they're published." actions={can("content.edit") && <Button onClick={() => setCreate(true)}><FilePlus2 className="size-4" /> Create page</Button>} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onChange={setTab} tabs={[{ value: "all", label: "All", count: counts.all }, { value: "built-in", label: "Built-in", count: counts["built-in"] }, { value: "custom", label: "Custom", count: counts.custom }, { value: "attention", label: "In progress" }]} />
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
          <Input className="pl-9" placeholder="Search pages" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search pages" />
        </div>
      </div>
      {list.error && !list.data ? (
        <Alert tone="error" title="Couldn't load pages">{list.error}</Alert>
      ) : !list.data ? (
        <Card className="divide-y divide-ink-100">{Array.from({ length: 8 }, (_, i) => <div key={i} className="p-4"><Skeleton className="h-5 w-1/2" /></div>)}</Card>
      ) : !rows.length ? (
        <EmptyState icon={FileText} title="No pages here" body={q ? "No page matches your search." : "Nothing in this view."} />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-ink-100">
            {rows.map((p) => (
              <li key={p.id} className="group flex items-center gap-4 px-5 py-3.5 transition hover:bg-ink-50/60">
                <Link href={`/content/pages/${p.id}/`} className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-medium">
                    <span className="truncate">{p.title}</span>
                    {p.system && <Lock className="size-3.5 shrink-0 text-ink-300" aria-label="Built-in page" />}
                  </p>
                  <p className="truncate text-xs text-ink-500">{p.path === "/" ? "/" : `${p.path}/`} · edited {ago(p.updatedAt)}{p.updatedBy && ` by ${p.updatedBy}`}</p>
                </Link>
                <div className="hidden sm:block"><WorkflowBadge workflow={p.workflow} live={p.live} pending={p.pendingChanges} /></div>
                <Dropdown trigger={<button className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700" aria-label={`Actions for ${p.title}`}><MoreHorizontal className="size-4" /></button>}>
                  {(close) => (
                    <>
                      <MenuItem icon={FileText} onClick={() => (close(), router.push(`/content/pages/${p.id}/`))}>Edit</MenuItem>
                      {p.live && <MenuItem icon={Eye} onClick={() => (close(), window.open(`${WEB_URL}${p.path === "/" ? "/" : p.path + "/"}`, "_blank", "noopener"))}>View on website</MenuItem>}
                      {can("content.edit") && <MenuItem icon={Copy} onClick={() => (close(), void duplicate(p))}>Duplicate</MenuItem>}
                      {can("content.publish") && !p.system && !p.live && <MenuItem icon={Trash2} danger onClick={() => (close(), setDel(p))}>Delete</MenuItem>}
                    </>
                  )}
                </Dropdown>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <CreatePage open={create} onClose={() => setCreate(false)} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={() => void remove()} title={`Delete “${del?.title}”?`} body="The page and its version history are removed. This can't be undone." confirmLabel="Delete page" danger />
    </>
  );
}

// ───────────────────────── Page editor
function summary(s: Section) {
  const d = s.data;
  const pick = ["title", "eyebrow", "label", "name", "text", "url"].map((k) => d[k]).find((v) => typeof v === "string" && v.trim()) as string | undefined;
  if (s.type === "app") return (sectionDef("app")?.fields[0] as { options?: { value: string; label: string }[] })?.options?.find((o) => o.value === d.app)?.label;
  return pick?.replace(/[*_#`]/g, "").slice(0, 60);
}

function AddSection({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (type: string) => void }) {
  const [q, setQ] = useState("");
  const defs = SECTIONS.filter((d) => !d.system && (!q || `${d.label} ${d.description}`.toLowerCase().includes(q.toLowerCase())));
  const cats = [...new Set(defs.map((d) => d.category))];
  return (
    <Modal open={open} onClose={onClose} title="Add a section" size="lg" footer={<Button variant="ghost" onClick={onClose}>Cancel</Button>}>
      <Input placeholder="Search sections" value={q} onChange={(e) => setQ(e.target.value)} autoFocus aria-label="Search sections" className="mb-4" />
      <div className="max-h-[56vh] space-y-5 overflow-y-auto pr-1">
        {cats.map((c) => (
          <div key={c}>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-400">{c}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {defs.filter((d) => d.category === c).map((d) => (
                <button key={d.type} type="button" onClick={() => (onAdd(d.type), onClose(), setQ(""))} className="rounded-xl border border-ink-200 p-3 text-left transition hover:border-brand-400 hover:bg-brand-50/40">
                  <p className="text-sm font-medium">{d.label}</p>
                  <p className="mt-0.5 text-xs text-ink-500">{d.description}</p>
                </button>
              ))}
            </div>
          </div>
        ))}
        {!defs.length && <p className="py-8 text-center text-sm text-ink-500">No section matches “{q}”.</p>}
      </div>
    </Modal>
  );
}

const newId = () => Math.random().toString(36).slice(2, 12).padEnd(10, "0");

function SeoForm({ seo, onChange, title, path, canEdit }: { seo: Seo; onChange: (s: Seo) => void; title: string; path: string; canEdit: boolean }) {
  const set = (k: keyof Seo, v: unknown) => onChange({ ...seo, [k]: v });
  const shownTitle = seo.title || title;
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
      <fieldset disabled={!canEdit} className="space-y-4">
        <Field label="Search title" hint="Shown in search results and the browser tab. Leave empty to use the page title. Up to 70 characters."><Input value={seo.title ?? ""} onChange={(e) => set("title", e.target.value)} maxLength={70} /></Field>
        <Field label="Search description" hint="One or two sentences, up to 170 characters."><Textarea rows={3} value={seo.description ?? ""} onChange={(e) => set("description", e.target.value)} maxLength={170} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Share title" hint="For Facebook, LinkedIn and messaging apps."><Input value={seo.shareTitle ?? ""} onChange={(e) => set("shareTitle", e.target.value)} maxLength={90} /></Field>
          <Field label="Share description"><Input value={seo.shareDescription ?? ""} onChange={(e) => set("shareDescription", e.target.value)} maxLength={200} /></Field>
        </div>
        <div className="space-y-1.5"><p className="text-sm font-medium text-ink-700">Share image</p><MediaField value={seo.shareImage ?? ""} onChange={(v) => set("shareImage", v)} accept="image" /><p className="text-xs text-ink-500">1200 × 630 pixels works best.</p></div>
        <Field label="Canonical address" hint="Only if this content's main copy lives at another https address."><Input value={seo.canonical ?? ""} onChange={(e) => set("canonical", e.target.value)} placeholder="https://" /></Field>
        <Switch checked={!!seo.noindex} onChange={(v) => set("noindex", v)} label="Hide from search engines" description="Adds noindex. The page still works for anyone with the link." />
      </fieldset>
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-400">Search result preview</p>
        <Card className="p-4">
          <p className="truncate text-xs text-ink-500">{WEB_URL.replace(/^https?:\/\//, "")}{path === "/" ? "" : path}</p>
          <p className="mt-1 line-clamp-1 text-[17px] text-[#1a0dab]">{shownTitle}{shownTitle && " · Youth Startup Bangladesh"}</p>
          <p className="mt-1 line-clamp-2 text-[13px] text-ink-600">{seo.description || <span className="text-ink-400">Add a description so search engines don&apos;t pick a random sentence.</span>}</p>
        </Card>
        {seo.noindex && <Alert tone="warning" className="mt-3">This page won&apos;t appear in search results.</Alert>}
      </div>
    </div>
  );
}

export function PageEditor() {
  const { id } = useParams<{ id: string }>();
  const can = useCan();
  const page = useApi<PageEdit>(`/admin/cms/pages/${id}`);
  const [draft, setDraft] = useState<Content & { slug: string } | null>(null);
  const [base, setBase] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [tab, setTab] = useState<"content" | "seo" | "settings">("content");
  const [lang, setLang] = useState<Lang>("en");
  const [add, setAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const canEdit = can("content.edit") && page.data?.workflow !== "archived";

  const load = useCallback((p: PageEdit) => {
    const d = { ...structuredClone(p.content), slug: p.slug };
    setDraft(d);
    setBase(JSON.stringify(d));
    setSel((cur) => (cur && d.sections.some((s) => s.id === cur) ? cur : (d.sections[0]?.id ?? null)));
  }, []);
  useEffect(() => {
    if (page.data) load(page.data);
  }, [page.data, load]);
  const dirty = !!draft && JSON.stringify(draft) !== base;
  useUnsavedGuard(dirty);

  const save = useCallback(async () => {
    if (!draft || !dirty) return;
    setSaving(true);
    setErrors([]);
    try {
      const r = await api<PageEdit>("PUT", `/admin/cms/pages/${id}`, { title: draft.title, sections: draft.sections, seo: draft.seo, ...(page.data?.system ? {} : { slug: draft.slug }) });
      page.mutate(r);
      load(r);
      toast("Draft saved");
    } catch (e) {
      toast("Couldn't save", e instanceof Error ? e.message : undefined, "error");
    } finally {
      setSaving(false);
    }
  }, [draft, dirty, id, page, load]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void save();
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [save]);

  const action = async (a: string, extra?: { note?: string; at?: string }) => {
    setErrors([]);
    try {
      const r = await api<PageEdit>("POST", `/admin/cms/pages/${id}/action`, { action: a, ...extra });
      page.mutate(r);
      load(r);
      toast({ submit: "Sent for review", approve: "Approved", return: "Returned to the author", publish: "Published", schedule: "Scheduled", unpublish: "Taken off the website", archive: "Archived", restore: "Restored as a draft" }[a] ?? "Done");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Something went wrong.";
      if (e instanceof ApiClientError && e.fields) setErrors(Object.values(e.fields));
      toast("Couldn't do that", msg, "error");
    }
  };

  if (page.error && !page.data) return <Alert tone="error" title="Couldn't open this page">{page.error}</Alert>;
  if (!page.data || !draft) return <div className="space-y-4"><Skeleton className="h-10 w-1/3" /><Skeleton className="h-[420px]" /></div>;
  const p = page.data;
  const sections = draft.sections;
  const current = sections.find((s) => s.id === sel) ?? null;
  const def = current ? sectionDef(current.type) : undefined;
  const setSections = (next: Section[]) => setDraft({ ...draft, sections: next });
  const update = (sid: string, patch: Partial<Section>) => setSections(sections.map((s) => (s.id === sid ? { ...s, ...patch } : s)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= sections.length) return;
    const next = [...sections];
    [next[i], next[j]] = [next[j], next[i]];
    setSections(next);
  };
  const insert = (type: string) => {
    const d = sectionDef(type)!;
    const s: Section = { id: newId(), type, data: structuredClone(d.defaults) };
    const at = current ? sections.indexOf(current) + 1 : sections.length;
    setSections([...sections.slice(0, at), s, ...sections.slice(at)]);
    setSel(s.id);
  };
  const missing = sections.reduce((n, s) => n + missingBangla(sectionDef(s.type)?.fields ?? [], s.data), 0);

  return (
    <>
      <PageHeader
        back={{ href: "/content/pages/", label: "Pages" }}
        title={<span className="flex items-center gap-2">{draft.title || "Untitled page"}{p.system && <Badge tone="outline"><Lock className="mr-1 size-3" /> Built-in</Badge>}</span>}
        description={<>{p.live ? <a href={`${WEB_URL}${p.path === "/" ? "/" : p.path + "/"}`} target="_blank" rel="noopener noreferrer" className="hover:underline">{p.path === "/" ? "/" : `${p.path}/`}</a> : `${p.path}/`} · version {p.version}</>}
        actions={
          <>
            <RevisionsButton path={`/admin/cms/pages/${id}/revisions`} onRestored={() => void page.reload()} />
            <PreviewButton path={`/admin/cms/pages/${id}/preview`} disabled={dirty} />
            {canEdit && <Button onClick={() => void save()} disabled={!dirty || saving}>{saving ? "Saving…" : dirty ? "Save draft" : "Saved"}</Button>}
          </>
        }
      />
      {errors.length > 0 && <Alert tone="error" title="Fix these before publishing" className="mb-5"><ul className="list-disc pl-5">{errors.map((e, i) => <li key={i}>{e}</li>)}</ul></Alert>}
      <div className="grid gap-6 xl:grid-cols-[1fr_280px]">
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <Tabs value={tab} onChange={setTab} tabs={[{ value: "content", label: "Sections", count: sections.length }, { value: "seo", label: "SEO & sharing" }, { value: "settings", label: "Page settings" }]} />
            {tab === "content" && <LangSwitch value={lang} onChange={setLang} missing={missing} />}
          </div>
          {tab === "content" && (
            <div className="grid gap-5 lg:grid-cols-[250px_1fr]">
              <div>
                <ol className="space-y-1.5" aria-label="Sections on this page">
                  {sections.map((s, i) => {
                    const d = sectionDef(s.type);
                    return (
                      <li key={s.id}>
                        <div className={cn("group flex items-center gap-1 rounded-xl border bg-white pr-1 transition", sel === s.id ? "border-brand-500 ring-2 ring-brand-100" : "border-ink-200 hover:border-ink-300", s.hidden && "opacity-60")}>
                          <button type="button" onClick={() => setSel(s.id)} className="min-w-0 flex-1 px-3 py-2 text-left" aria-current={sel === s.id}>
                            <p className="flex items-center gap-1.5 text-[13px] font-medium">
                              <span className="w-4 text-[11px] tabular-nums text-ink-400">{i + 1}</span>
                              <span className="truncate">{d?.label ?? s.type}</span>
                              {d?.system && <Lock className="size-3 shrink-0 text-ink-300" />}
                            </p>
                            <p className="truncate pl-5 text-[11px] text-ink-500">{s.hidden ? "Hidden" : (summary(s) ?? " ")}</p>
                          </button>
                          {canEdit && (
                            <div className="flex flex-col">
                              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded p-0.5 text-ink-400 hover:text-ink-800 disabled:opacity-20" aria-label="Move up"><ArrowUp className="size-3.5" /></button>
                              <button type="button" onClick={() => move(i, 1)} disabled={i === sections.length - 1} className="rounded p-0.5 text-ink-400 hover:text-ink-800 disabled:opacity-20" aria-label="Move down"><ArrowDown className="size-3.5" /></button>
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
                {canEdit && <Button variant="outline" className="mt-3 w-full" onClick={() => setAdd(true)}><Plus className="size-4" /> Add section</Button>}
                {!sections.length && <p className="mt-3 text-center text-xs text-ink-500">This page has no sections yet.</p>}
              </div>
              <Card className="min-w-0 p-5 md:p-6">
                {current && def ? (
                  <>
                    <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-ink-100 pb-4">
                      <div>
                        <p className="font-semibold">{def.label}</p>
                        <p className="text-sm text-ink-500">{def.description}</p>
                      </div>
                      {canEdit && (
                        <div className="flex gap-1">
                          <Button size="sm" variant="ghost" onClick={() => update(current.id, { hidden: !current.hidden })}>{current.hidden ? <><Eye className="size-4" /> Show</> : <><EyeOff className="size-4" /> Hide</>}</Button>
                          {!def.system && <Button size="sm" variant="ghost" onClick={() => { const c = { ...structuredClone(current), id: newId() }; const at = sections.indexOf(current) + 1; setSections([...sections.slice(0, at), c, ...sections.slice(at)]); setSel(c.id); }}><Copy className="size-4" /> Duplicate</Button>}
                          {!def.system && <Button size="sm" variant="ghost" className="text-red-700" onClick={() => { const i = sections.indexOf(current); setSections(sections.filter((s) => s.id !== current.id)); setSel(sections[i + 1]?.id ?? sections[i - 1]?.id ?? null); }}><Trash2 className="size-4" /> Remove</Button>}
                        </div>
                      )}
                    </div>
                    {def.system && <Alert tone="info" className="mb-5">This is a built-in feature of the platform. You can move it, hide it or add a notice above it; its content comes from member records.</Alert>}
                    <fieldset disabled={!canEdit} className="space-y-5">
                      <FieldsForm fields={def.system ? def.fields.filter((f) => f.key !== "app") : def.fields} data={current.data} onChange={(d) => update(current.id, { data: d })} lang={lang} />
                      {!def.fields.length && <p className="text-sm text-ink-500">This section has no settings. It shows live data from the platform.</p>}
                    </fieldset>
                  </>
                ) : (
                  <EmptyState icon={LayoutTemplate} title="Choose a section" body={sections.length ? "Pick a section on the left to edit it." : "Add the first section to start building this page."} action={canEdit && !sections.length ? <Button onClick={() => setAdd(true)}>Add section</Button> : undefined} />
                )}
              </Card>
            </div>
          )}
          {tab === "seo" && <Card className="p-6"><SeoForm seo={draft.seo} onChange={(seo) => setDraft({ ...draft, seo })} title={draft.title} path={p.path} canEdit={canEdit} /></Card>}
          {tab === "settings" && (
            <Card className="max-w-2xl space-y-5 p-6">
              <fieldset disabled={!canEdit} className="space-y-5">
                <Field label="Page title" required><Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} maxLength={160} /></Field>
                <Field label="Address" hint={p.system ? "Built-in pages keep their address." : p.live ? "Changing the address of a live page breaks links to it. Update menus afterwards." : `${WEB_URL.replace(/^https?:\/\//, "")}/p/${draft.slug}/`}>
                  <Input value={draft.slug} onChange={(e) => setDraft({ ...draft, slug: slugify(e.target.value) })} disabled={p.system} maxLength={80} />
                </Field>
              </fieldset>
              <dl className="grid grid-cols-[140px_1fr] gap-y-1.5 border-t border-ink-100 pt-4 text-sm">
                <dt className="text-ink-500">Template</dt><dd className="capitalize">{p.template}</dd>
                <dt className="text-ink-500">Last edited</dt><dd>{dhaka(p.updatedAt)}{p.updatedBy && ` by ${p.updatedBy}`}</dd>
                {p.publishedAt && <><dt className="text-ink-500">Last published</dt><dd>{dhaka(p.publishedAt)}</dd></>}
                {p.reviewRequestedBy && <><dt className="text-ink-500">Sent for review by</dt><dd>{p.reviewRequestedBy}</dd></>}
              </dl>
            </Card>
          )}
        </div>
        <div className="space-y-4 xl:sticky xl:top-6 xl:self-start">
          <WorkflowPanel info={p} dirty={dirty} saving={saving} onAction={action} />
          {dirty && canEdit && <Button variant="ghost" className="w-full" onClick={() => page.data && load(page.data)}>Discard unsaved changes</Button>}
          <p className="px-1 text-xs text-ink-400">Ctrl + S saves the draft.</p>
        </div>
      </div>
      <AddSection open={add} onClose={() => setAdd(false)} onAdd={insert} />
    </>
  );
}
