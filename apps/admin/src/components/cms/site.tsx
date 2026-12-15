"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronRight, CornerDownRight, Megaphone, Pencil, Plus, Scale, Trash2, Blocks, ClipboardCheck, FileText, Newspaper, BookOpenText, Images, Menu as MenuIcon, Globe, Undo2 } from "lucide-react";
import { SECTIONS, sectionDef, WEBSITE_DEFAULTS, type NavItem, type Section, type WebsiteSettings } from "@ysb/shared";
import { Alert, Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, Field, Input, Modal, Select, Skeleton, Switch, Tabs, Textarea } from "@ysb/ui/primitives";
import { cn } from "@/lib/cn";
import { api, ApiClientError } from "@/lib/api";
import { useApi } from "@/lib/admin-api";
import { useCan, useSession } from "@/lib/session";
import { toast } from "@/lib/store";
import { PageHeader, WEB_URL } from "../shell";
import { WorkflowBadge } from "../badges";
import { FieldsForm, LangSwitch, MarkdownInput, type Lang } from "./fields";
import { MediaField } from "./media";
import { PreviewButton, RevisionsButton, dhaka } from "./workflow";
import { useUnsavedGuard } from "./guard";

const newId = () => Math.random().toString(36).slice(2, 12).padEnd(10, "0");

// ───────────────────────── Menus
export function NavigationEditor() {
  const can = useCan();
  const [menu, setMenu] = useState<"header" | "footer">("header");
  const data = useApi<NavItem[]>(`/admin/cms/navigation/${menu}`);
  const [items, setItems] = useState<NavItem[]>([]);
  const [base, setBase] = useState("");
  const [edit, setEdit] = useState<NavItem | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (data.data) (setItems(data.data), setBase(JSON.stringify(data.data)));
  }, [data.data]);
  const dirty = JSON.stringify(items) !== base;
  useUnsavedGuard(dirty);
  const canEdit = can("content.publish");
  const top = items.filter((i) => !i.parentId);
  const kids = (id: string) => items.filter((i) => i.parentId === id);
  // Keep the flat array ordered as top-level items, each followed by its children.
  const flatten = (tops: NavItem[], all: NavItem[]) => tops.flatMap((t) => [t, ...all.filter((i) => i.parentId === t.id)]);
  const moveTop = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= top.length) return;
    const t = [...top];
    [t[i], t[j]] = [t[j], t[i]];
    setItems(flatten(t, items));
  };
  const moveChild = (parent: string, i: number, d: -1 | 1) => {
    const c = kids(parent);
    const j = i + d;
    if (j < 0 || j >= c.length) return;
    [c[i], c[j]] = [c[j], c[i]];
    setItems(flatten(top, [...items.filter((x) => x.parentId !== parent), ...c]));
  };
  const indent = (it: NavItem) => {
    const idx = top.indexOf(it);
    const parent = top[idx - 1];
    if (!parent || kids(it.id).length) return;
    setItems(flatten(top.filter((t) => t.id !== it.id), items.map((x) => (x.id === it.id ? { ...x, parentId: parent.id } : x))));
  };
  const outdent = (it: NavItem) => {
    const parentIdx = top.findIndex((t) => t.id === it.parentId);
    const t = [...top];
    t.splice(parentIdx + 1, 0, { ...it, parentId: null });
    setItems(flatten(t, items.filter((x) => x.id !== it.id)));
  };
  const remove = (it: NavItem) => setItems(items.filter((x) => x.id !== it.id && x.parentId !== it.id));
  const upsert = (it: NavItem) => setItems(items.some((x) => x.id === it.id) ? items.map((x) => (x.id === it.id ? it : x)) : [...items, it]);
  const save = async () => {
    setBusy(true);
    try {
      const r = await api<NavItem[]>("PUT", `/admin/cms/navigation/${menu}`, { items });
      setItems(r);
      setBase(JSON.stringify(r));
      toast("Menu saved", "The website shows it within a minute.");
    } catch (e) {
      toast("Couldn't save the menu", e instanceof Error ? e.message : undefined, "error");
    } finally {
      setBusy(false);
    }
  };
  const row = (it: NavItem, i: number, child?: string) => (
    <div className={cn("flex items-center gap-2 rounded-xl border border-ink-200 bg-white px-3 py-2.5", child && "ml-8")}>
      {child && <CornerDownRight className="size-4 shrink-0 text-ink-300" />}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{it.label}{it.label_bn && <span className="ml-2 font-bn font-normal text-ink-400">{it.label_bn}</span>}</p>
        <p className="truncate text-xs text-ink-500">{kids(it.id).length ? `${kids(it.id).length} links in this group` : it.href}</p>
      </div>
      {canEdit && (
        <div className="flex items-center">
          <button className="rounded p-1 text-ink-400 hover:text-ink-800 disabled:opacity-20" onClick={() => (child ? moveChild(child, i, -1) : moveTop(i, -1))} disabled={i === 0} aria-label="Move up"><ArrowUp className="size-4" /></button>
          <button className="rounded p-1 text-ink-400 hover:text-ink-800 disabled:opacity-20" onClick={() => (child ? moveChild(child, i, 1) : moveTop(i, 1))} disabled={child ? i === kids(child).length - 1 : i === top.length - 1} aria-label="Move down"><ArrowDown className="size-4" /></button>
          {child ? (
            <button className="rounded p-1 text-ink-400 hover:text-ink-800" onClick={() => outdent(it)} aria-label="Move out of group" title="Move out of the group"><Undo2 className="size-4" /></button>
          ) : (
            <button className="rounded p-1 text-ink-400 hover:text-ink-800 disabled:opacity-20" onClick={() => indent(it)} disabled={i === 0 || kids(it.id).length > 0} aria-label="Put in the group above" title="Put inside the item above"><ChevronRight className="size-4" /></button>
          )}
          <button className="rounded p-1 text-ink-400 hover:text-ink-800" onClick={() => setEdit(it)} aria-label={`Edit ${it.label}`}><Pencil className="size-4" /></button>
          <button className="rounded p-1 text-ink-400 hover:text-red-700" onClick={() => remove(it)} aria-label={`Remove ${it.label}`}><Trash2 className="size-4" /></button>
        </div>
      )}
    </div>
  );
  return (
    <>
      <PageHeader
        eyebrow="Site structure"
        title="Menus"
        description={menu === "header" ? "Links across the top of every page. An item with links inside it becomes a dropdown." : "Footer columns: each top-level item is a column heading with links under it."}
        actions={canEdit && <><Button variant="outline" onClick={() => setEdit({ id: newId(), label: "", href: "/" })}><Plus className="size-4" /> Add link</Button><Button onClick={() => void save()} disabled={!dirty || busy}>{busy ? "Saving…" : "Save menu"}</Button></>}
      />
      <Tabs className="mb-5" value={menu} onChange={(m) => (dirty && !confirm("Discard unsaved menu changes?") ? null : setMenu(m))} tabs={[{ value: "header", label: "Header" }, { value: "footer", label: "Footer" }]} />
      {!canEdit && <Alert tone="info" className="mb-4">Menus change the live website straight away, so editing them needs the Publish permission.</Alert>}
      {!data.data ? (
        <Skeleton className="h-64" />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-2">
            {top.map((t, i) => (
              <div key={t.id} className="space-y-2">
                {row(t, i)}
                {kids(t.id).map((c, j) => <div key={c.id}>{row(c, j, t.id)}</div>)}
              </div>
            ))}
            {!top.length && <EmptyState icon={MenuIcon} title="This menu is empty" body="Add links to show them on the website." />}
          </div>
          <Card className="h-fit p-5 text-sm text-ink-600">
            <p className="font-medium text-ink-900">Tips</p>
            <ul className="mt-2 list-disc space-y-1.5 pl-4">
              <li>Use addresses on this site like <code>/events</code>, or full https addresses for other sites.</li>
              <li>Use <ChevronRight className="inline size-3.5" /> to put a link inside the item above it. One level only.</li>
              <li>Keep the header to six or seven items so it fits on laptops.</li>
            </ul>
          </Card>
        </div>
      )}
      {edit && <NavItemForm item={edit} isFooterColumn={menu === "footer" && !edit.parentId} onClose={() => setEdit(null)} onSave={(it) => (upsert(it), setEdit(null))} />}
    </>
  );
}

function NavItemForm({ item, onClose, onSave, isFooterColumn }: { item: NavItem; onClose: () => void; onSave: (i: NavItem) => void; isFooterColumn: boolean }) {
  const [d, setD] = useState(item);
  return (
    <Modal open onClose={onClose} title={item.label ? "Edit link" : "Add link"} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button onClick={() => onSave(d)} disabled={!d.label.trim()}>Done</Button></>}>
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Label" required><Input value={d.label} onChange={(e) => setD({ ...d, label: e.target.value })} maxLength={60} autoFocus /></Field>
          <Field label="Label (বাংলা)"><Input className="font-bn" value={d.label_bn ?? ""} onChange={(e) => setD({ ...d, label_bn: e.target.value })} maxLength={60} /></Field>
        </div>
        <Field label="Link" hint={isFooterColumn ? "Column headings aren't links; this is ignored." : "/page or https://…"}><Input value={d.href} onChange={(e) => setD({ ...d, href: e.target.value })} /></Field>
        {d.parentId && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Description" hint="Shown under the link in dropdowns."><Input value={d.description ?? ""} onChange={(e) => setD({ ...d, description: e.target.value })} maxLength={120} /></Field>
            <Field label="Description (বাংলা)"><Input className="font-bn" value={d.description_bn ?? ""} onChange={(e) => setD({ ...d, description_bn: e.target.value })} maxLength={120} /></Field>
          </div>
        )}
      </div>
    </Modal>
  );
}

// ───────────────────────── Announcements
type Ann = { id: string; text: string; text_bn: string; linkLabel: string; href: string; tone: "brand" | "info" | "warning"; publish: "Published" | "Draft"; startsAt: string | null; endsAt: string | null; notifiedAt: string | null; live: boolean };
const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() + 6 * 3600_000).toISOString().slice(0, 16) : "");
const fromLocal = (v: string) => (v ? `${v}:00+06:00` : null);

export function Announcements() {
  const can = useCan();
  const list = useApi<Ann[]>("/admin/cms/announcements");
  const [edit, setEdit] = useState<Ann | "new" | null>(null);
  const [del, setDel] = useState<Ann | null>(null);
  const remove = async () => {
    if (!del) return;
    try {
      await api("DELETE", `/admin/cms/announcements/${del.id}`);
      toast("Deleted");
      void list.reload();
    } catch (e) {
      toast("Couldn't delete", e instanceof Error ? e.message : undefined, "error");
    }
  };
  return (
    <>
      <PageHeader eyebrow="Site structure" title="Announcements" description="A short bar above the header on every page. The newest live announcement is shown." actions={can("content.edit") && <Button onClick={() => setEdit("new")}><Plus className="size-4" /> New announcement</Button>} />
      {!list.data ? (
        <Skeleton className="h-48" />
      ) : !list.data.length ? (
        <EmptyState icon={Megaphone} title="No announcements" body="Use them for deadlines, event registrations or service notices." action={can("content.edit") ? <Button onClick={() => setEdit("new")}>New announcement</Button> : undefined} />
      ) : (
        <div className="space-y-3">
          {list.data.map((a) => (
            <Card key={a.id} className="flex flex-wrap items-center gap-4 p-4">
              <span className={cn("size-2.5 shrink-0 rounded-full", a.live ? "bg-brand-500" : "bg-ink-300")} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{a.text}</p>
                <p className="text-xs text-ink-500">
                  {a.live ? "Showing now" : a.publish === "Published" ? (a.startsAt && new Date(a.startsAt) > new Date() ? `Starts ${dhaka(a.startsAt)}` : "Ended") : "Draft"}
                  {a.endsAt && a.live && ` · until ${dhaka(a.endsAt)}`}
                  {a.notifiedAt && " · members notified"}
                </p>
              </div>
              <Badge tone={a.tone === "warning" ? "amber" : a.tone === "info" ? "blue" : "green"}>{a.tone}</Badge>
              <Button size="sm" variant="ghost" onClick={() => setEdit(a)}><Pencil className="size-4" /> Edit</Button>
              {can("content.publish") && <Button size="sm" variant="ghost" className="text-red-700" onClick={() => setDel(a)} aria-label="Delete"><Trash2 className="size-4" /></Button>}
            </Card>
          ))}
        </div>
      )}
      {edit && <AnnForm a={edit} onClose={() => setEdit(null)} onSaved={() => void list.reload()} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={() => void remove()} title="Delete this announcement?" body="It disappears from the website straight away." confirmLabel="Delete" danger />
    </>
  );
}

function AnnForm({ a, onClose, onSaved }: { a: Ann | "new"; onClose: () => void; onSaved: () => void }) {
  const can = useCan();
  const isNew = a === "new";
  const [d, setD] = useState({ text: isNew ? "" : a.text, text_bn: isNew ? "" : a.text_bn, linkLabel: isNew ? "" : a.linkLabel, href: isNew ? "" : a.href, tone: isNew ? "brand" : a.tone, startsAt: isNew ? "" : toLocal(a.startsAt), endsAt: isNew ? "" : toLocal(a.endsAt) });
  const [notify, setNotify] = useState(false);
  const [err, setErr] = useState<string>();
  const live = !isNew && a.publish === "Published";
  const save = async (publish: "Published" | "Draft") => {
    setErr(undefined);
    try {
      await api(isNew ? "POST" : "PUT", isNew ? "/admin/cms/announcements" : `/admin/cms/announcements/${a.id}`, { ...d, startsAt: fromLocal(d.startsAt), endsAt: fromLocal(d.endsAt), publish, notifyMembers: notify && publish === "Published" });
      toast(publish === "Published" ? "Announcement published" : "Saved as draft");
      onSaved();
      onClose();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : "Couldn't save.");
    }
  };
  const tones = { brand: "bg-brand-800 text-white", info: "bg-blue-50 text-blue-900", warning: "bg-amber-100 text-amber-900" };
  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? "New announcement" : "Edit announcement"}
      size="lg"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button>{(!live || can("content.publish")) && <Button variant="outline" onClick={() => void save("Draft")} disabled={!d.text.trim()}>{live ? "Unpublish" : "Save draft"}</Button>}{can("content.publish") && <Button onClick={() => void save("Published")} disabled={!d.text.trim()}>{live ? "Update" : "Publish"}</Button>}</>}
    >
      <div className="space-y-4">
        {err && <Alert tone="error">{err}</Alert>}
        <div className={cn("rounded-lg px-4 py-2 text-center text-sm", tones[d.tone])}>{d.text || "Your announcement"}{d.href && <span className="ml-2 font-medium underline">{d.linkLabel || "Learn more"} →</span>}</div>
        <Field label="Text" required hint="One short sentence. Up to 200 characters."><Input value={d.text} onChange={(e) => setD({ ...d, text: e.target.value })} maxLength={200} autoFocus /></Field>
        <Field label="Text (বাংলা)"><Input className="font-bn" value={d.text_bn} onChange={(e) => setD({ ...d, text_bn: e.target.value })} maxLength={200} /></Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Link label"><Input value={d.linkLabel} onChange={(e) => setD({ ...d, linkLabel: e.target.value })} maxLength={40} placeholder="Learn more" /></Field>
          <Field label="Link"><Input value={d.href} onChange={(e) => setD({ ...d, href: e.target.value })} placeholder="/events" /></Field>
          <Field label="Colour"><Select value={d.tone} onChange={(e) => setD({ ...d, tone: e.target.value as Ann["tone"] })}><option value="brand">Green</option><option value="info">Blue</option><option value="warning">Amber</option></Select></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Show from" hint="Bangladesh time. Empty: straight away."><Input type="datetime-local" value={d.startsAt} onChange={(e) => setD({ ...d, startsAt: e.target.value })} /></Field>
          <Field label="Show until" hint="Empty: until you remove it."><Input type="datetime-local" value={d.endsAt} onChange={(e) => setD({ ...d, endsAt: e.target.value })} /></Field>
        </div>
        {can("content.publish") && (isNew || !a.notifiedAt) && <Switch checked={notify} onChange={setNotify} label="Also notify members" description="Sends one in-app and phone notification to every active member when you publish. Use sparingly." />}
      </div>
    </Modal>
  );
}

// ───────────────────────── Reusable blocks
type Block = { id: string; name: string; type: string; label: string; section: Section; usedOn: string[]; updatedAt: string };

export function BlocksScreen() {
  const can = useCan();
  const list = useApi<Block[]>("/admin/cms/blocks");
  const [edit, setEdit] = useState<Block | "new" | null>(null);
  const [del, setDel] = useState<Block | null>(null);
  const remove = async () => {
    if (!del) return;
    try {
      await api("DELETE", `/admin/cms/blocks/${del.id}`);
      toast("Block deleted");
      void list.reload();
    } catch (e) {
      toast("Couldn't delete", e instanceof Error ? e.message : undefined, "error");
    }
  };
  return (
    <>
      <PageHeader eyebrow="Site structure" title="Reusable blocks" description="A section saved once and placed on many pages with the “Reusable block” section. Editing it updates every page at once." actions={can("content.publish") && <Button onClick={() => setEdit("new")}><Plus className="size-4" /> New block</Button>} />
      {!can("content.publish") && <Alert tone="info" className="mb-4">Blocks change live pages immediately, so editing them needs the Publish permission.</Alert>}
      {!list.data ? (
        <Skeleton className="h-48" />
      ) : !list.data.length ? (
        <EmptyState icon={Blocks} title="No reusable blocks" body="Good candidates: a standard call to action, the contact strip, a partners row." />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-ink-100">
            {list.data.map((b) => (
              <li key={b.id} className="flex items-center gap-4 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{b.name}</p>
                  <p className="truncate text-xs text-ink-500">{b.label} · {b.usedOn.length ? `on ${b.usedOn.join(", ")}` : "not used yet"}</p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => setEdit(b)}><Pencil className="size-4" /> {can("content.publish") ? "Edit" : "View"}</Button>
                {can("content.publish") && <Button size="sm" variant="ghost" className="text-red-700" onClick={() => setDel(b)} disabled={b.usedOn.length > 0} title={b.usedOn.length ? "Remove it from pages first" : undefined} aria-label="Delete"><Trash2 className="size-4" /></Button>}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {edit && <BlockForm b={edit} onClose={() => setEdit(null)} onSaved={() => void list.reload()} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={() => void remove()} title={`Delete “${del?.name}”?`} body="This can't be undone." confirmLabel="Delete" danger />
    </>
  );
}

function BlockForm({ b, onClose, onSaved }: { b: Block | "new"; onClose: () => void; onSaved: () => void }) {
  const can = useCan();
  const isNew = b === "new";
  const [name, setName] = useState(isNew ? "" : b.name);
  const [section, setSection] = useState<Section | null>(isNew ? null : structuredClone(b.section));
  const [lang, setLang] = useState<Lang>("en");
  const def = section ? sectionDef(section.type) : undefined;
  const save = async () => {
    try {
      await api(isNew ? "POST" : "PUT", isNew ? "/admin/cms/blocks" : `/admin/cms/blocks/${b.id}`, { name, section });
      toast(isNew ? "Block created" : "Block saved", isNew ? undefined : "Every page using it is updated.");
      onSaved();
      onClose();
    } catch (e) {
      toast("Couldn't save", e instanceof Error ? e.message : undefined, "error");
    }
  };
  return (
    <Modal open onClose={onClose} title={isNew ? "New reusable block" : name} size="lg" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button>{can("content.publish") && <Button onClick={() => void save()} disabled={!name.trim() || !section}>Save block</Button>}</>}>
      <fieldset disabled={!can("content.publish")} className="space-y-5">
        {!isNew && <div className="flex justify-end"><RevisionsButton path={`/admin/cms/blocks/${b.id}/revisions`} onRestored={() => (onSaved(), onClose())} /></div>}
        <Field label="Name" required hint="Only staff see this."><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></Field>
        {!section ? (
          <Field label="Section type">
            <Select value="" onChange={(e) => { const d = sectionDef(e.target.value); if (d) setSection({ id: newId(), type: d.type, data: structuredClone(d.defaults) }); }}>
              <option value="">Choose…</option>
              {SECTIONS.filter((s) => !s.system && s.type !== "block").map((s) => <option key={s.type} value={s.type}>{s.category} · {s.label}</option>)}
            </Select>
          </Field>
        ) : (
          def && (
            <>
              <div className="flex items-center justify-between border-t border-ink-100 pt-4">
                <p className="font-medium">{def.label}</p>
                <LangSwitch value={lang} onChange={setLang} />
              </div>
              <FieldsForm fields={def.fields} data={section.data} onChange={(data) => setSection({ ...section, data })} lang={lang} />
            </>
          )
        )}
      </fieldset>
    </Modal>
  );
}

// ───────────────────────── Policies
type Policy = { id: string; slug: string; title: string; body: string; liveTitle: string; version: number; effectiveDate: string | null; publish: string; pendingChanges: boolean; legalReviewed: boolean; updatedAt: string };

export function PoliciesScreen() {
  const can = useCan();
  const list = useApi<Policy[]>("/admin/cms/policies");
  const [sel, setSel] = useState<string | null>(null);
  const [d, setD] = useState<{ title: string; body: string } | null>(null);
  const [base, setBase] = useState("");
  const [pub, setPub] = useState(false);
  const [legal, setLegal] = useState(false);
  const p = list.data?.find((x) => x.id === sel) ?? null;
  useEffect(() => {
    if (!sel && list.data?.length) setSel(list.data[0].id);
  }, [list.data, sel]);
  useEffect(() => {
    if (p) {
      const v = { title: p.title, body: p.body };
      setD(v);
      setBase(JSON.stringify(v));
      setLegal(p.legalReviewed);
    }
  }, [p?.id, p?.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = !!d && JSON.stringify(d) !== base;
  useUnsavedGuard(dirty);
  const save = async () => {
    if (!p || !d) return;
    try {
      await api("PUT", `/admin/cms/policies/${p.id}`, d);
      toast("Draft saved");
      await list.reload();
    } catch (e) {
      toast("Couldn't save", e instanceof Error ? e.message : undefined, "error");
    }
  };
  const publish = async () => {
    if (!p) return;
    try {
      const r = await api<{ version: number }>("POST", `/admin/cms/policies/${p.id}/publish`, { legalReviewed: legal });
      toast(`Version ${r.version} published`, "Effective from today.");
      setPub(false);
      await list.reload();
    } catch (e) {
      toast("Couldn't publish", e instanceof Error ? e.message : undefined, "error");
    }
  };
  return (
    <>
      <PageHeader eyebrow="Site structure" title="Policies" description="Privacy, terms, safeguarding and other policies. Each publish creates a new numbered version with today's effective date." />
      {!list.data ? (
        <Skeleton className="h-80" />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
          <nav className="space-y-1" aria-label="Policies">
            {list.data.map((x) => (
              <button key={x.id} onClick={() => (!dirty || confirm("Discard unsaved changes?")) && setSel(x.id)} className={cn("w-full rounded-xl border px-3 py-2.5 text-left transition", sel === x.id ? "border-brand-500 bg-white ring-2 ring-brand-100" : "border-transparent hover:bg-white")}>
                <p className="text-sm font-medium">{x.liveTitle}</p>
                <p className="text-xs text-ink-500">v{x.version}{x.pendingChanges && " · draft changes"}{!x.legalReviewed && " · not legally reviewed"}</p>
              </button>
            ))}
          </nav>
          {p && d && (
            <Card className="min-w-0 space-y-5 p-5 md:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <a className="text-sm text-ink-500 hover:underline" href={`${WEB_URL}/policies/${p.slug}/`} target="_blank" rel="noopener noreferrer">/policies/{p.slug}/</a>
                <div className="flex flex-wrap gap-2">
                  <RevisionsButton path={`/admin/cms/policies/${p.id}/revisions`} onRestored={() => void list.reload()} />
                  <PreviewButton path={`/admin/cms/policies/${p.id}/preview`} disabled={dirty} />
                  {can("content.edit") && <Button variant="outline" onClick={() => void save()} disabled={!dirty}>Save draft</Button>}
                  {can("content.publish") && <Button onClick={() => setPub(true)} disabled={dirty || !p.pendingChanges}>Publish new version</Button>}
                </div>
              </div>
              {!p.legalReviewed && <Alert tone="warning">The website marks this policy as a draft for consultation until a lawyer has reviewed it.</Alert>}
              <fieldset disabled={!can("content.edit")} className="space-y-4">
                <Field label="Title"><Input value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} maxLength={160} /></Field>
                <MarkdownInput value={d.body} onChange={(body) => setD({ ...d, body })} max={60000} rows={22} label="Policy text" />
              </fieldset>
              <p className="text-xs text-ink-500">Live version {p.version}{p.effectiveDate && `, effective ${new Date(p.effectiveDate).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`}.</p>
            </Card>
          )}
        </div>
      )}
      <Modal open={pub} onClose={() => setPub(false)} title={`Publish version ${(p?.version ?? 0) + 1}?`} description="Members see the new text straight away. The previous version stays in the history." footer={<><Button variant="ghost" onClick={() => setPub(false)}>Cancel</Button><Button onClick={() => void publish()}>Publish</Button></>}>
        <Switch checked={legal} onChange={setLegal} label="A lawyer has reviewed this version" description="Only tick this if it's true. It removes the 'draft for consultation' notice." />
      </Modal>
    </>
  );
}

// ───────────────────────── Review queue
type Q = { kind: "page" | "news" | "stories"; id: string; title: string; workflow: "in_review" | "approved" | "scheduled"; by: string; since: string; scheduledAt: string | null };
const qHref = (q: Q) => (q.kind === "page" ? `/content/pages/${q.id}/` : `/content/${q.kind}/${q.id}/`);

export function ReviewQueue() {
  const list = useApi<Q[]>("/admin/cms/review");
  const [tab, setTab] = useState<"in_review" | "approved" | "scheduled">("in_review");
  const rows = (list.data ?? []).filter((q) => q.workflow === tab);
  const count = (w: Q["workflow"]) => list.data?.filter((q) => q.workflow === w).length;
  const icon = { page: FileText, news: Newspaper, stories: BookOpenText };
  return (
    <>
      <PageHeader title="Review queue" description="Changes waiting for a reviewer, approved and ready to publish, or scheduled. Oldest first." />
      <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[{ value: "in_review", label: "Needs review", count: count("in_review") }, { value: "approved", label: "Approved", count: count("approved") }, { value: "scheduled", label: "Scheduled", count: count("scheduled") }]} />
      {!list.data ? (
        <Skeleton className="h-48" />
      ) : !rows.length ? (
        <EmptyState icon={ClipboardCheck} title="Nothing here" body={tab === "in_review" ? "No changes are waiting for review." : tab === "approved" ? "Nothing approved is waiting to be published." : "Nothing is scheduled."} />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-ink-100">
            {rows.map((q) => {
              const I = icon[q.kind];
              return (
                <li key={`${q.kind}-${q.id}`}>
                  <Link href={qHref(q)} className="flex items-center gap-4 px-5 py-3.5 transition hover:bg-ink-50/60">
                    <span className="flex size-9 items-center justify-center rounded-lg bg-ink-100 text-ink-500"><I className="size-4" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{q.title}</p>
                      <p className="text-xs text-ink-500">{q.kind === "page" ? "Page" : q.kind === "news" ? "News" : "Story"}{q.by && ` · sent by ${q.by}`} · {dhaka(q.since)}</p>
                    </div>
                    {q.scheduledAt ? <Badge tone="blue">{dhaka(q.scheduledAt)}</Badge> : <WorkflowBadge workflow={q.workflow} />}
                    <ChevronRight className="size-4 text-ink-300" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </>
  );
}

// ───────────────────────── Website settings
export function WebsiteSettingsScreen() {
  const data = useApi<{ settings: WebsiteSettings; canChangeApproval: boolean }>("/admin/cms/settings");
  const [s, setS] = useState<WebsiteSettings | null>(null);
  const [base, setBase] = useState("");
  const [busy, setBusy] = useState(false);
  const [errs, setErrs] = useState<Record<string, string>>({});
  useEffect(() => {
    if (data.data) (setS(data.data.settings), setBase(JSON.stringify(data.data.settings)));
  }, [data.data]);
  const dirty = !!s && JSON.stringify(s) !== base;
  useUnsavedGuard(dirty);
  if (!s || !data.data) return data.error ? <Alert tone="error">{data.error}</Alert> : <Skeleton className="h-96" />;
  const set = <K extends keyof WebsiteSettings>(k: K, v: WebsiteSettings[K]) => setS({ ...s, [k]: v });
  const save = async () => {
    setBusy(true);
    setErrs({});
    try {
      const { requireApproval, ...rest } = s;
      const body = data.data!.canChangeApproval ? { ...rest, requireApproval } : rest;
      const r = await api<{ settings: WebsiteSettings }>("PUT", "/admin/cms/settings", body);
      setS(r.settings);
      setBase(JSON.stringify(r.settings));
      toast("Settings saved", "The website picks them up within a minute.");
    } catch (e) {
      if (e instanceof ApiClientError && e.fields) setErrs(e.fields);
      toast("Couldn't save", e instanceof Error ? e.message : undefined, "error");
    } finally {
      setBusy(false);
    }
  };
  const sec = (title: string, desc: string, body: React.ReactNode) => (
    <Card>
      <CardHeader title={title} description={desc} />
      <div className="space-y-4 p-5 pt-0">{body}</div>
    </Card>
  );
  return (
    <>
      <PageHeader eyebrow="Settings" title="Website" description="Name, contact details, look and search settings for the public website." actions={<Button onClick={() => void save()} disabled={!dirty || busy}>{busy ? "Saving…" : "Save settings"}</Button>} />
      <div className="grid gap-6 lg:grid-cols-2">
        {sec("Identity", "Shown in the header, footer and browser tab.", <>
          <Field label="Site name"><Input value={s.siteName} onChange={(e) => set("siteName", e.target.value)} maxLength={80} /></Field>
          <Field label="Tagline"><Input value={s.tagline} onChange={(e) => set("tagline", e.target.value)} maxLength={120} /></Field>
          <Field label="Footer text"><Textarea rows={3} value={s.footerTagline} onChange={(e) => set("footerTagline", e.target.value)} maxLength={300} /></Field>
          <Field label="Footer bottom line" hint="Empty: © year and site name."><Input value={s.footerNote} onChange={(e) => set("footerNote", e.target.value)} maxLength={300} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Header button label"><Input value={s.headerCtaLabel} onChange={(e) => set("headerCtaLabel", e.target.value)} maxLength={30} /></Field>
            <Field label="Header button link"><Input value={s.headerCtaHref} onChange={(e) => set("headerCtaHref", e.target.value)} /></Field>
          </div>
        </>)}
        {sec("Contact", "Shown in the footer and on the Contact page.", <>
          <Field label="Email" error={errs.contactEmail}><Input type="email" value={s.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} /></Field>
          <Field label="Phone"><Input value={s.contactPhone} onChange={(e) => set("contactPhone", e.target.value)} maxLength={40} /></Field>
          <Field label="Address"><Input value={s.address} onChange={(e) => set("address", e.target.value)} maxLength={200} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            {(["facebook", "linkedin", "youtube", "instagram", "x"] as const).map((k) => (
              <Field key={k} label={{ facebook: "Facebook", linkedin: "LinkedIn", youtube: "YouTube", instagram: "Instagram", x: "X" }[k]} error={errs[`social.${k}`]}>
                <Input value={s.social[k] ?? ""} onChange={(e) => set("social", { ...s.social, [k]: e.target.value })} placeholder="https://" />
              </Field>
            ))}
          </div>
        </>)}
        {sec("Look", "Brand colour and typeface for the website.", <>
          <Field label="Brand colour" hint={`Default ${WEBSITE_DEFAULTS.brandColor}. Pick a dark enough colour for white text.`} error={errs.brandColor}>
            <div className="flex items-center gap-3">
              <input type="color" value={/^#[0-9a-f]{6}$/i.test(s.brandColor) ? s.brandColor : "#15803d"} onChange={(e) => set("brandColor", e.target.value)} className="h-10 w-14 cursor-pointer rounded-lg border border-ink-200 bg-white p-1" aria-label="Pick brand colour" />
              <Input value={s.brandColor} onChange={(e) => set("brandColor", e.target.value)} maxLength={7} className="w-32 font-mono" />
              {s.brandColor !== WEBSITE_DEFAULTS.brandColor && <Button size="sm" variant="ghost" onClick={() => set("brandColor", WEBSITE_DEFAULTS.brandColor)}>Reset</Button>}
            </div>
          </Field>
          <Field label="Typeface"><Select value={s.font} onChange={(e) => set("font", e.target.value as WebsiteSettings["font"])}><option value="inter">Inter (default)</option><option value="hind">Hind Siliguri first (Bangla-led)</option><option value="system">Device system font (fastest)</option></Select></Field>
          <Switch checked={s.languageSwitch} onChange={(v) => set("languageSwitch", v)} label="English / বাংলা switch" description="Show the language switch in the header." />
        </>)}
        {sec("Search & sharing", "Defaults when a page doesn't set its own.", <>
          <Field label="Title pattern" hint="%s is replaced with the page title."><Input value={s.seoTitleTemplate} onChange={(e) => set("seoTitleTemplate", e.target.value)} maxLength={80} /></Field>
          <Field label="Default description"><Textarea rows={2} value={s.seoDescription} onChange={(e) => set("seoDescription", e.target.value)} maxLength={170} /></Field>
          <div className="space-y-1.5"><p className="text-sm font-medium text-ink-700">Default share image</p><MediaField value={s.seoShareImage ?? ""} onChange={(v) => set("seoShareImage", v)} /></div>
          <Switch checked={s.blockIndexing} onChange={(v) => set("blockIndexing", v)} label="Hide the whole site from search engines" description="For staging copies. Leave off on the real website." />
        </>)}
        {sec("Publishing & availability", "", <>
          <Switch checked={s.requireApproval} onChange={(v) => set("requireApproval", v)} label="Require approval before publishing" description={data.data.canChangeApproval ? "Changes must be approved by a reviewer before they go live." : "Only a National Admin can change this."} />
          <Switch checked={s.maintenance} onChange={(v) => set("maintenance", v)} label="Maintenance mode" description="Visitors see the message below. Signed-in staff still see the site." />
          {s.maintenance && <Field label="Maintenance message"><Input value={s.maintenanceMessage} onChange={(e) => set("maintenanceMessage", e.target.value)} maxLength={300} /></Field>}
        </>)}
      </div>
    </>
  );
}

// ───────────────────────── Home
export function CmsHome() {
  const me = useSession();
  const can = useCan();
  const q = useApi<Q[]>(can("content.view") ? "/admin/cms/review" : null);
  const pages = useApi<{ id: string; title: string; workflow: string; updatedAt: string; updatedBy: string; live: boolean; pendingChanges: boolean }[]>(can("content.view") ? "/admin/cms/pages" : null);
  const recent = useMemo(() => [...(pages.data ?? [])].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6), [pages.data]);
  const hour = Number(new Date().toLocaleString("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Dhaka" }));
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const waiting = q.data?.filter((x) => x.workflow === "in_review") ?? [];
  const tiles = [
    { href: "/content/pages/", label: "Pages", icon: FileText, perm: "content.view" },
    { href: "/content/news/", label: "News", icon: Newspaper, perm: "content.view" },
    { href: "/content/media/", label: "Media", icon: Images, perm: "content.view" },
    { href: "/content/navigation/", label: "Menus", icon: MenuIcon, perm: "content.view" },
    { href: "/content/policies/", label: "Policies", icon: Scale, perm: "content.view" },
    { href: "/settings/website/", label: "Website settings", icon: Globe, perm: "settings.website" },
  ].filter((t) => can(t.perm));
  return (
    <>
      <PageHeader title={`${greet}, ${me.name.split(" ")[0]}`} description="Here's what's happening with the website." actions={<Button variant="outline" href={WEB_URL} external>Open the website</Button>} />
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader title="Waiting for review" description={can("content.review") ? "Approve or return these." : "Sent for review by the team."} action={<Button size="sm" variant="ghost" href="/content/review/">Open queue</Button>} />
          {!q.data ? (
            <div className="space-y-2 p-5 pt-0">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-10" />)}</div>
          ) : !waiting.length ? (
            <p className="px-5 pb-6 text-sm text-ink-500">Nothing is waiting right now.</p>
          ) : (
            <ul className="divide-y divide-ink-100 border-t border-ink-100">
              {waiting.slice(0, 6).map((x) => (
                <li key={x.id}><Link href={qHref(x)} className="flex items-center justify-between gap-3 px-5 py-3 text-sm hover:bg-ink-50/60"><span className="truncate font-medium">{x.title}</span><span className="shrink-0 text-xs text-ink-500">{x.by} · {dhaka(x.since)}</span></Link></li>
              ))}
            </ul>
          )}
        </Card>
        <div className="grid grid-cols-2 gap-3 self-start sm:grid-cols-3 lg:grid-cols-2">
          {tiles.map((t) => (
            <Link key={t.href} href={t.href} className="group rounded-[var(--radius-card)] border border-ink-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-ink-300 hover:shadow-[var(--shadow-pop)]">
              <t.icon className="size-5 text-brand-700" />
              <p className="mt-3 text-sm font-medium">{t.label}</p>
            </Link>
          ))}
        </div>
        {can("content.view") && (
          <Card className="lg:col-span-2">
            <CardHeader title="Recently edited pages" />
            {!pages.data ? (
              <div className="p-5 pt-0"><Skeleton className="h-32" /></div>
            ) : (
              <ul className="divide-y divide-ink-100 border-t border-ink-100">
                {recent.map((p) => (
                  <li key={p.id}><Link href={`/content/pages/${p.id}/`} className="flex items-center gap-3 px-5 py-3 text-sm hover:bg-ink-50/60"><span className="flex-1 truncate font-medium">{p.title}</span><WorkflowBadge workflow={p.workflow as never} live={p.live} pending={p.pendingChanges} /><span className="hidden w-48 text-right text-xs text-ink-500 sm:block">{p.updatedBy || "—"} · {dhaka(p.updatedAt)}</span></Link></li>
                ))}
              </ul>
            )}
          </Card>
        )}
        {!can("content.view") && <Alert tone="info" className="lg:col-span-2">Your role works with the platform tools in the menu.</Alert>}
      </div>
    </>
  );
}
