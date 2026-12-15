"use client";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Plus, Trash2, Rocket, HelpCircle, Quote, Handshake, Users, ShieldCheck } from "lucide-react";
import { Alert, Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, Modal, Select, Skeleton, Switch, Textarea } from "@ysb/ui/primitives";
import { CmsIcon } from "@ysb/ui/icons";
import { api, ApiClientError } from "@/lib/api";
import { useApi } from "@/lib/admin-api";
import { useCan } from "@/lib/session";
import { toast } from "@/lib/store";
import { PageHeader } from "../shell";
import { MarkdownInput } from "./fields";
import { MediaField, Thumb, type Media } from "./media";
import { ICONS } from "@ysb/shared";

export type ModuleKind = "programmes" | "faqs" | "testimonials" | "partners" | "team";
type Item = Record<string, unknown> & { id: string; publish?: "Published" | "Draft"; consent?: { recorded: boolean; note: string; at: string | null } };
type F = { key: string; label: string; type?: "text" | "textarea" | "markdown" | "select" | "media" | "url" | "icon"; max?: number; required?: boolean; options?: [string, string][]; help?: string; bn?: boolean; half?: boolean };

/** Mirrors FIELDS in packages/core/src/services/cms-modules.ts, which cleans every value again on save. */
const CONFIG: Record<ModuleKind, { title: string; one: string; description: string; icon: React.ElementType; fields: F[]; primary: string; secondary?: (i: Item) => string; image?: string }> = {
  programmes: {
    title: "Programmes", one: "programme", icon: Rocket, primary: "name", secondary: (i) => [i.audience, i.tag].filter(Boolean).join(" · "),
    description: "Shown by the Programmes sections on the home page and the Programmes page.",
    fields: [
      { key: "name", label: "Name", max: 100, required: true, bn: true },
      { key: "summary", label: "Summary", type: "textarea", max: 400, required: true, bn: true },
      { key: "audience", label: "Who it's for", max: 60, half: true, help: "Shown as a label, e.g. Students." },
      { key: "tag", label: "Short tag", max: 30, half: true, help: "On the home page card, e.g. Flagship." },
      { key: "icon", label: "Icon", type: "icon" },
      { key: "ctaLabel", label: "Button label", max: 40, half: true },
      { key: "href", label: "Button link", type: "url", half: true },
    ],
  },
  faqs: {
    title: "FAQs", one: "question", icon: HelpCircle, primary: "question", secondary: (i) => String(i.category ?? ""),
    description: "Questions shown by FAQ sections set to use this list. Use categories to show different questions on different pages.",
    fields: [
      { key: "question", label: "Question", max: 200, required: true, bn: true },
      { key: "answer", label: "Answer", type: "markdown", max: 4000, required: true, bn: true },
      { key: "category", label: "Category", max: 60, help: "An FAQ section can show only one category, e.g. Awards." },
    ],
  },
  testimonials: {
    title: "Testimonials", one: "testimonial", icon: Quote, primary: "name", secondary: (i) => String(i.quote ?? "").slice(0, 90), image: "photo",
    description: "Quotes from members and partners. A testimonial can only be published after you record the person's consent.",
    fields: [
      { key: "quote", label: "Quote", type: "textarea", max: 600, required: true, bn: true },
      { key: "name", label: "Name", max: 80, required: true, half: true },
      { key: "role", label: "Role", max: 80, half: true },
      { key: "organisation", label: "Organisation", max: 100 },
      { key: "photoMediaId", label: "Photo", type: "media" },
    ],
  },
  partners: {
    title: "Partners", one: "partner", icon: Handshake, primary: "name", secondary: (i) => String(i.type ?? ""), image: "logo",
    description: "Logos for Partners sections. Only list organisations with a signed agreement.",
    fields: [
      { key: "name", label: "Organisation", max: 100, required: true },
      { key: "type", label: "Type", type: "select", options: ["University", "Corporate", "Government", "NGO", "Incubator", "International", "Sponsor", "Media"].map((x) => [x, x]), half: true },
      { key: "website", label: "Website", type: "url", half: true },
      { key: "description", label: "Description", type: "textarea", max: 300 },
      { key: "logoMediaId", label: "Logo", type: "media" },
    ],
  },
  team: {
    title: "Team", one: "team member", icon: Users, primary: "name", secondary: (i) => `${i.role ?? ""} · ${({ leadership: "Leadership", team: "Team", advisory: "Advisory council" } as Record<string, string>)[String(i.group)] ?? ""}`, image: "photo",
    description: "People shown on the About page. Only add people who have agreed to be listed.",
    fields: [
      { key: "name", label: "Name", max: 80, required: true, half: true },
      { key: "group", label: "Group", type: "select", options: [["leadership", "National leadership"], ["team", "Team"], ["advisory", "Advisory council"]], half: true },
      { key: "role", label: "Role", max: 100, required: true, bn: true },
      { key: "bio", label: "Short bio", type: "textarea", max: 600 },
      { key: "photoMediaId", label: "Photo", type: "media" },
    ],
  },
};

const s = (v: unknown) => (typeof v === "string" ? v : "");

function ItemForm({ kind, item, onClose, onSaved }: { kind: ModuleKind; item: Item | "new"; onClose: () => void; onSaved: () => void }) {
  const cfg = CONFIG[kind];
  const can = useCan();
  const isNew = item === "new";
  const [d, setD] = useState<Record<string, unknown>>(isNew ? {} : { ...item });
  const [consent, setConsent] = useState(isNew ? { recorded: false, note: "" } : { recorded: !!item.consent?.recorded, note: item.consent?.note ?? "" });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const live = !isNew && item.publish === "Published";
  const readOnly = !can("content.edit") || (live && !can("content.publish"));
  const save = async (publish?: "Published" | "Draft") => {
    setBusy(true);
    setErrs({});
    const body: Record<string, unknown> = {};
    for (const f of cfg.fields) {
      body[f.key] = d[f.key] ?? "";
      if (f.bn) body[`${f.key}_bn`] = d[`${f.key}_bn`] ?? "";
    }
    if (kind === "testimonials") body.consent = consent;
    if (publish) body.publish = publish;
    try {
      await api(isNew ? "POST" : "PUT", isNew ? `/admin/cms/modules/${kind}` : `/admin/cms/modules/${kind}/${item.id}`, body);
      toast(publish === "Published" ? "Published" : "Saved");
      onSaved();
      onClose();
    } catch (e) {
      if (e instanceof ApiClientError) setErrs(e.fields ?? { _: e.message });
      toast("Couldn't save", e instanceof Error ? e.message : undefined, "error");
    } finally {
      setBusy(false);
    }
  };
  const field = (f: F, bn = false) => {
    const key = bn ? `${f.key}_bn` : f.key;
    const label = bn ? `${f.label} (বাংলা)` : f.label;
    const v = s(d[key]);
    const set = (x: unknown) => setD({ ...d, [key]: x });
    switch (f.type) {
      case "textarea":
        return <Field key={key} label={label} required={f.required && !bn} hint={f.help} error={errs[key]}><Textarea rows={3} value={v} onChange={(e) => set(e.target.value)} maxLength={f.max} className={bn ? "font-bn" : undefined} /></Field>;
      case "markdown":
        return <div key={key} className="space-y-1.5"><p className="text-sm font-medium text-ink-700">{label}{f.required && !bn && <span className="text-red-600">*</span>}</p><MarkdownInput value={v} onChange={set} max={f.max} rows={6} label={label} bn={bn} />{errs[key] && <p className="text-xs text-red-600">{errs[key]}</p>}</div>;
      case "select":
        return <Field key={key} label={label}><Select value={v || f.options![0][0]} onChange={(e) => set(e.target.value)}>{f.options!.map(([o, l]) => <option key={o} value={o}>{l}</option>)}</Select></Field>;
      case "media":
        return <div key={key} className="space-y-1.5"><p className="text-sm font-medium text-ink-700">{label}</p><MediaField value={v} onChange={set} accept="image" /></div>;
      case "icon":
        return (
          <Field key={key} label={label}>
            <Select value={v} onChange={(e) => set(e.target.value)}>
              <option value="">No icon</option>
              {ICONS.map((i) => <option key={i} value={i}>{i}</option>)}
            </Select>
          </Field>
        );
      default:
        return <Field key={key} label={label} required={f.required && !bn} hint={f.help} error={errs[key]}><Input value={v} onChange={(e) => set(e.target.value)} maxLength={f.type === "url" ? 500 : f.max} placeholder={f.type === "url" ? "https://… or /page/" : undefined} className={bn ? "font-bn" : undefined} /></Field>;
    }
  };
  const cannotPublish = kind === "testimonials" && !consent.recorded;
  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? `Add ${cfg.one}` : `Edit ${cfg.one}`}
      size="lg"
      footer={
        readOnly ? (
          <Button variant="ghost" onClick={onClose}>Close</Button>
        ) : (
          <>
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            {!live && <Button variant="outline" onClick={() => void save(isNew ? "Draft" : undefined)} disabled={busy}>Save as draft</Button>}
            {can("content.publish") && <Button onClick={() => void save("Published")} disabled={busy || cannotPublish} title={cannotPublish ? "Record consent first" : undefined}>{live ? "Save and update website" : "Publish"}</Button>}
          </>
        )
      }
    >
      <fieldset disabled={readOnly} className="space-y-4">
        {errs._ && <Alert tone="error">{errs._}</Alert>}
        {readOnly && live && <Alert tone="info">This is on the website. Editing it needs the Publish permission.</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          {cfg.fields.map((f) => (
            <div key={f.key} className={f.half ? "" : "sm:col-span-2 space-y-4"}>
              {field(f)}
              {f.bn && field(f, true)}
            </div>
          ))}
        </div>
        {kind === "testimonials" && (
          <Card className="border-amber-200 bg-amber-50/50 p-4">
            <Switch checked={consent.recorded} onChange={(v) => setConsent({ ...consent, recorded: v })} label="The person agreed to be quoted" description="Their name, words and photo will be public on the website." />
            <Field label="How consent was given" hint="e.g. Signed form, 12 March, kept by the Secretariat."><Input value={consent.note} onChange={(e) => setConsent({ ...consent, note: e.target.value })} maxLength={300} /></Field>
          </Card>
        )}
      </fieldset>
    </Modal>
  );
}

export function ModuleScreen({ kind }: { kind: ModuleKind }) {
  const cfg = CONFIG[kind];
  const can = useCan();
  const list = useApi<Item[]>(`/admin/cms/modules/${kind}`);
  const media = useApi<{ items: Media[] }>(cfg.image ? "/admin/cms/media?kind=image" : null);
  const [items, setItems] = useState<Item[]>([]);
  const [edit, setEdit] = useState<Item | "new" | null>(null);
  const [del, setDel] = useState<Item | null>(null);
  const [orderDirty, setOrderDirty] = useState(false);
  useEffect(() => {
    if (list.data) (setItems(list.data), setOrderDirty(false));
  }, [list.data]);
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    setItems(next);
    setOrderDirty(true);
  };
  const saveOrder = async () => {
    try {
      await api("PUT", `/admin/cms/modules/${kind}/order`, { ids: items.map((i) => i.id) });
      toast("Order saved");
      void list.reload();
    } catch (e) {
      toast("Couldn't save the order", e instanceof Error ? e.message : undefined, "error");
    }
  };
  const toggle = async (it: Item) => {
    try {
      await api("PUT", `/admin/cms/modules/${kind}/${it.id}`, { publish: it.publish === "Published" ? "Draft" : "Published" });
      toast(it.publish === "Published" ? "Hidden from the website" : "Published");
      void list.reload();
    } catch (e) {
      toast("Couldn't change it", e instanceof Error ? e.message : undefined, "error");
    }
  };
  const remove = async () => {
    if (!del) return;
    try {
      await api("DELETE", `/admin/cms/modules/${kind}/${del.id}`);
      toast("Deleted");
      void list.reload();
    } catch (e) {
      toast("Couldn't delete", e instanceof Error ? e.message : undefined, "error");
    }
  };
  const img = (it: Item) => {
    const id = s(it[`${cfg.image}MediaId`]);
    return id ? media.data?.items.find((m) => m.id === id) : undefined;
  };
  return (
    <>
      <PageHeader
        eyebrow="Collections"
        title={cfg.title}
        description={cfg.description}
        actions={
          <>
            {orderDirty && can("content.publish") && <Button variant="outline" onClick={() => void saveOrder()}>Save order</Button>}
            {can("content.edit") && <Button onClick={() => setEdit("new")}><Plus className="size-4" /> Add {cfg.one}</Button>}
          </>
        }
      />
      {list.error && !list.data ? (
        <Alert tone="error" title="Couldn't load">{list.error}</Alert>
      ) : !list.data ? (
        <Card className="divide-y divide-ink-100">{Array.from({ length: 5 }, (_, i) => <div key={i} className="p-4"><Skeleton className="h-5 w-1/2" /></div>)}</Card>
      ) : !items.length ? (
        <EmptyState icon={cfg.icon} title={`No ${cfg.title.toLowerCase()} yet`} body={`Sections that use ${cfg.title.toLowerCase()} stay hidden until something is published here.`} action={can("content.edit") ? <Button onClick={() => setEdit("new")}>Add {cfg.one}</Button> : undefined} />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-ink-100">
            {items.map((it, i) => {
              const m = img(it);
              return (
                <li key={it.id} className="flex items-center gap-3 px-4 py-3">
                  {can("content.publish") && (
                    <div className="flex flex-col">
                      <button onClick={() => move(i, -1)} disabled={i === 0} className="p-0.5 text-ink-400 hover:text-ink-800 disabled:opacity-20" aria-label="Move up"><ArrowUp className="size-3.5" /></button>
                      <button onClick={() => move(i, 1)} disabled={i === items.length - 1} className="p-0.5 text-ink-400 hover:text-ink-800 disabled:opacity-20" aria-label="Move down"><ArrowDown className="size-3.5" /></button>
                    </div>
                  )}
                  {cfg.image ? (
                    <span className="size-10 shrink-0 overflow-hidden rounded-lg border border-ink-200 bg-ink-50">{m && <Thumb m={m} className="size-full" />}</span>
                  ) : kind === "programmes" ? (
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700"><CmsIcon name={s(it.icon)} className="size-5" /></span>
                  ) : null}
                  <button className="min-w-0 flex-1 text-left" onClick={() => setEdit(it)}>
                    <p className="truncate font-medium">{s(it[cfg.primary]) || "Untitled"}</p>
                    {cfg.secondary && <p className="truncate text-xs text-ink-500">{cfg.secondary(it) || " "}</p>}
                  </button>
                  {kind === "testimonials" && (it.consent?.recorded ? <Badge tone="green"><ShieldCheck className="mr-1 size-3" /> Consent</Badge> : <Badge tone="amber">No consent</Badge>)}
                  <Badge tone={it.publish === "Published" ? "green" : "neutral"}>{it.publish === "Published" ? "Published" : "Draft"}</Badge>
                  <div className="flex">
                    {can("content.publish") && <Button size="sm" variant="ghost" onClick={() => void toggle(it)} aria-label={it.publish === "Published" ? "Hide" : "Publish"} title={it.publish === "Published" ? "Hide from the website" : "Publish"}>{it.publish === "Published" ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</Button>}
                    <Button size="sm" variant="ghost" onClick={() => setEdit(it)} aria-label="Edit"><Pencil className="size-4" /></Button>
                    {can("content.publish") && <Button size="sm" variant="ghost" className="text-red-700" onClick={() => setDel(it)} aria-label="Delete"><Trash2 className="size-4" /></Button>}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      {edit && <ItemForm kind={kind} item={edit} onClose={() => setEdit(null)} onSaved={() => void list.reload()} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={() => void remove()} title={`Delete this ${cfg.one}?`} body="It's removed from every page that shows it. This can't be undone." confirmLabel="Delete" danger />
    </>
  );
}
