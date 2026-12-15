"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Newspaper, Plus, Search, Star, Trash2, BookOpenText, Users } from "lucide-react";
import type { Workflow } from "@ysb/shared";
import { Alert, Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, Modal, Skeleton, Switch, Tabs, Textarea } from "@ysb/ui/primitives";
import { api, ApiClientError } from "@/lib/api";
import { useApi } from "@/lib/admin-api";
import { useCan } from "@/lib/session";
import { toast } from "@/lib/store";
import { PageHeader, WEB_URL } from "../shell";
import { WorkflowBadge } from "../badges";
import { MarkdownInput } from "./fields";
import { MediaField } from "./media";
import { PreviewButton, RevisionsButton, WorkflowPanel, type WfInfo } from "./workflow";
import { useUnsavedGuard } from "./guard";

export type Kind = "news" | "stories";
type Row = { id: string; kind: Kind; title: string; slug: string; category: string; date: string; workflow: Workflow; live: boolean; pendingChanges: boolean; featured: boolean; scheduledAt: string | null; updatedBy: string; updatedAt: string };
type Draft = { title: string; slug: string; category: string; author: string; excerpt: string; bodyMd: string; coverMediaId?: string | null; featured?: boolean; seoTitle?: string; seoDescription?: string; canonical?: string; noindex?: boolean };
type Edit = WfInfo & { id: string; kind: Kind; content: Draft; date: string; communitySubmission: boolean };

const NAMES = { news: { one: "news article", title: "News", icon: Newspaper, path: "news" }, stories: { one: "story", title: "Stories", icon: BookOpenText, path: "stories" } } as const;
const fmt = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export function ArticleList({ kind }: { kind: Kind }) {
  const n = NAMES[kind];
  const can = useCan();
  const router = useRouter();
  const list = useApi<Row[]>(`/admin/cms/articles/${kind}`);
  const [tab, setTab] = useState<"all" | "live" | "progress" | "archived">("all");
  const [q, setQ] = useState("");
  const [create, setCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const rows = useMemo(
    () =>
      (list.data ?? [])
        .filter((r) => (tab === "live" ? r.live : tab === "progress" ? r.workflow !== "published" && r.workflow !== "archived" : tab === "archived" ? r.workflow === "archived" : r.workflow !== "archived"))
        .filter((r) => !q || `${r.title} ${r.category}`.toLowerCase().includes(q.toLowerCase())),
    [list.data, tab, q],
  );
  const make = async () => {
    setBusy(true);
    try {
      const r = await api<{ id: string }>("POST", `/admin/cms/articles/${kind}`, { title: title.trim() });
      router.push(`/content/${n.path}/${r.id}/`);
    } catch (e) {
      toast("Couldn't create", e instanceof Error ? e.message : undefined, "error");
      setBusy(false);
    }
  };
  return (
    <>
      <PageHeader
        title={n.title}
        description={kind === "news" ? "Announcements and updates for the News page." : "Founder and campus stories by the team, and member submissions once they have been accepted."}
        actions={can("content.edit") && <Button onClick={() => setCreate(true)}><Plus className="size-4" /> New {n.one}</Button>}
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onChange={setTab} tabs={[{ value: "all", label: "All" }, { value: "live", label: "On the website" }, { value: "progress", label: "In progress" }, { value: "archived", label: "Archived" }]} />
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
          <Input className="pl-9" placeholder={`Search ${n.title.toLowerCase()}`} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        </div>
      </div>
      {list.error && !list.data ? (
        <Alert tone="error" title="Couldn't load">{list.error}</Alert>
      ) : !list.data ? (
        <Card className="divide-y divide-ink-100">{Array.from({ length: 6 }, (_, i) => <div key={i} className="p-4"><Skeleton className="h-5 w-2/3" /></div>)}</Card>
      ) : !rows.length ? (
        <EmptyState icon={n.icon} title={q ? "Nothing matches" : `No ${n.title.toLowerCase()} here`} body={q ? "Try another search." : `Write the first ${n.one}.`} action={can("content.edit") && !q ? <Button onClick={() => setCreate(true)}>New {n.one}</Button> : undefined} />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-ink-100">
            {rows.map((r) => (
              <li key={r.id}>
                <Link href={`/content/${n.path}/${r.id}/`} className="flex items-center gap-4 px-5 py-3.5 transition hover:bg-ink-50/60">
                  <span className="hidden w-24 shrink-0 text-xs tabular-nums text-ink-500 sm:block">{fmt(r.date)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 font-medium"><span className="truncate">{r.title}</span>{r.featured && <Star className="size-3.5 shrink-0 fill-amber-400 text-amber-400" aria-label="Featured" />}</p>
                    <p className="truncate text-xs text-ink-500">{r.category || "No category"}{r.updatedBy && ` · edited by ${r.updatedBy}`}</p>
                  </div>
                  <WorkflowBadge workflow={r.workflow} live={r.live} pending={r.pendingChanges} />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Modal open={create} onClose={() => setCreate(false)} title={`New ${n.one}`} footer={<><Button variant="ghost" onClick={() => setCreate(false)}>Cancel</Button><Button onClick={() => void make()} disabled={busy || title.trim().length < 2}>Create draft</Button></>}>
        <Field label="Title" required><Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} autoFocus onKeyDown={(e) => e.key === "Enter" && title.trim().length > 1 && void make()} /></Field>
      </Modal>
    </>
  );
}

export function ArticleEditor({ kind }: { kind: Kind }) {
  const n = NAMES[kind];
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const can = useCan();
  const a = useApi<Edit>(`/admin/cms/articles/${kind}/${id}`);
  const cats = useApi<Row[]>(`/admin/cms/articles/${kind}`);
  const [d, setD] = useState<Draft | null>(null);
  const [base, setBase] = useState("");
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<"write" | "seo">("write");
  const [del, setDel] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const canEdit = can("content.edit") && a.data?.workflow !== "archived";
  const load = useCallback((e: Edit) => {
    setD(structuredClone(e.content));
    setBase(JSON.stringify(e.content));
  }, []);
  useEffect(() => {
    if (a.data) load(a.data);
  }, [a.data, load]);
  const dirty = !!d && JSON.stringify(d) !== base;
  useUnsavedGuard(dirty);
  const save = useCallback(async () => {
    if (!d || !dirty) return;
    setSaving(true);
    try {
      const r = await api<Edit>("PUT", `/admin/cms/articles/${kind}/${id}`, { ...d, coverMediaId: d.coverMediaId || null });
      a.mutate(r);
      load(r);
      toast("Draft saved");
    } catch (e) {
      toast("Couldn't save", e instanceof Error ? e.message : undefined, "error");
    } finally {
      setSaving(false);
    }
  }, [d, dirty, kind, id, a, load]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") (e.preventDefault(), void save());
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [save]);
  const action = async (act: string, extra?: { note?: string; at?: string }) => {
    setErrors([]);
    try {
      const r = await api<Edit>("POST", `/admin/cms/articles/${kind}/${id}/action`, { action: act, ...extra });
      a.mutate(r);
      load(r);
      toast({ submit: "Sent for review", approve: "Approved", return: "Returned to the author", publish: "Published", schedule: "Scheduled", unpublish: "Taken off the website", archive: "Archived", restore: "Restored as a draft" }[act] ?? "Done");
    } catch (e) {
      if (e instanceof ApiClientError && e.fields) setErrors(Object.values(e.fields));
      toast("Couldn't do that", e instanceof Error ? e.message : undefined, "error");
    }
  };
  const remove = async () => {
    try {
      await api("DELETE", `/admin/cms/articles/${kind}/${id}`);
      toast("Deleted");
      router.push(`/content/${n.path}/`);
    } catch (e) {
      toast("Couldn't delete", e instanceof Error ? e.message : undefined, "error");
    }
  };
  if (a.error && !a.data) return <Alert tone="error" title="Couldn't open this">{a.error}</Alert>;
  if (!a.data || !d) return <div className="space-y-4"><Skeleton className="h-10 w-1/3" /><Skeleton className="h-[420px]" /></div>;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD({ ...d, [k]: v });
  const categories = [...new Set((cats.data ?? []).map((r) => r.category).filter(Boolean))];
  const path = `/${n.path}/${d.slug}/`;
  return (
    <>
      <PageHeader
        back={{ href: `/content/${n.path}/`, label: n.title }}
        title={d.title || "Untitled"}
        description={<>{a.data.live ? <a href={`${WEB_URL}${path}`} target="_blank" rel="noopener noreferrer" className="hover:underline">{path}</a> : path}{a.data.communitySubmission && <Badge tone="blue" className="ml-2"><Users className="mr-1 size-3" /> Member submission</Badge>}</>}
        actions={
          <>
            <RevisionsButton path={`/admin/cms/articles/${kind}/${id}/revisions`} onRestored={() => void a.reload()} />
            <PreviewButton path={`/admin/cms/articles/${kind}/${id}/preview`} disabled={dirty} />
            {canEdit && <Button onClick={() => void save()} disabled={!dirty || saving}>{saving ? "Saving…" : dirty ? "Save draft" : "Saved"}</Button>}
          </>
        }
      />
      {errors.length > 0 && <Alert tone="error" title="Fix these before publishing" className="mb-5"><ul className="list-disc pl-5">{errors.map((e, i) => <li key={i}>{e}</li>)}</ul></Alert>}
      <div className="grid gap-6 xl:grid-cols-[1fr_280px]">
        <div className="min-w-0">
          <Tabs className="mb-4" value={tab} onChange={setTab} tabs={[{ value: "write", label: "Write" }, { value: "seo", label: "SEO & sharing" }]} />
          <fieldset disabled={!canEdit}>
            {tab === "write" ? (
              <Card className="space-y-5 p-5 md:p-6">
                <Field label="Title" required><Input value={d.title} onChange={(e) => set("title", e.target.value)} maxLength={200} className="text-lg font-medium" /></Field>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Category">
                    <Input list={`cats-${kind}`} value={d.category} onChange={(e) => set("category", e.target.value)} maxLength={60} />
                  </Field>
                  <datalist id={`cats-${kind}`}>{categories.map((c) => <option key={c} value={c} />)}</datalist>
                  <Field label="Author"><Input value={d.author} onChange={(e) => set("author", e.target.value)} maxLength={80} /></Field>
                  <Field label="Address"><Input value={d.slug} onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-"))} maxLength={80} /></Field>
                </div>
                <Field label="Summary" hint="Shown in lists and under the headline. Up to 300 characters."><Textarea rows={2} value={d.excerpt} onChange={(e) => set("excerpt", e.target.value)} maxLength={300} /></Field>
                <div className="space-y-1.5"><p className="text-sm font-medium text-ink-700">Cover image</p><MediaField value={d.coverMediaId ?? ""} onChange={(v) => set("coverMediaId", v || null)} accept="image" /></div>
                <div className="space-y-1.5">
                  <p className="text-sm font-medium text-ink-700">Body</p>
                  <MarkdownInput value={d.bodyMd} onChange={(v) => set("bodyMd", v)} max={60000} rows={18} label="Body" />
                  <p className="text-xs text-ink-500">Markdown: ## for headings, **bold**, [link](https://…). Images from the Media library: ![description](address). Raw HTML isn&apos;t allowed.</p>
                </div>
                <Switch checked={!!d.featured} onChange={(v) => set("featured", v)} label="Featured" description={kind === "stories" ? "Shown first on the Stories page." : "Highlighted on the News page."} />
              </Card>
            ) : (
              <Card className="space-y-4 p-6">
                <Field label="Search title" hint="Leave empty to use the headline. Up to 70 characters."><Input value={d.seoTitle ?? ""} onChange={(e) => set("seoTitle", e.target.value)} maxLength={70} /></Field>
                <Field label="Search description" hint="Leave empty to use the summary. Up to 170 characters."><Textarea rows={3} value={d.seoDescription ?? ""} onChange={(e) => set("seoDescription", e.target.value)} maxLength={170} /></Field>
                <Field label="Canonical address" hint="Only when the original is published elsewhere (https)."><Input value={d.canonical ?? ""} onChange={(e) => set("canonical", e.target.value)} placeholder="https://" /></Field>
                <Switch checked={!!d.noindex} onChange={(v) => set("noindex", v)} label="Hide from search engines" />
              </Card>
            )}
          </fieldset>
        </div>
        <div className="space-y-4 xl:sticky xl:top-6 xl:self-start">
          <WorkflowPanel info={a.data} dirty={dirty} saving={saving} onAction={action} />
          {dirty && canEdit && <Button variant="ghost" className="w-full" onClick={() => load(a.data!)}>Discard unsaved changes</Button>}
          {can("content.publish") && !a.data.live && <Button variant="ghost" className="w-full text-red-700" onClick={() => setDel(true)}><Trash2 className="size-4" /> Delete</Button>}
        </div>
      </div>
      <ConfirmDialog open={del} onClose={() => setDel(false)} onConfirm={() => void remove()} title={`Delete this ${n.one}?`} body="It and its version history are removed. This can't be undone." confirmLabel="Delete" danger />
    </>
  );
}
