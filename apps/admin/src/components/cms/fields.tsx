"use client";
/**
 * Forms generated from the section registry (@ysb/shared SECTIONS). The same definitions drive the server's
 * cleaning and the website's rendering, so a field added there shows up here without extra code.
 * Bangla: fields marked i18n have a `<key>_bn` twin, edited when the form's language switch is on বাংলা.
 */
import { useId, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Bold, ChevronDown, Copy, Eye, Heading2, Italic, Link2, List, ListOrdered, Plus, Trash2 } from "lucide-react";
import { ICONS, type FieldDef } from "@ysb/shared";
import { renderMarkdown } from "@ysb/core/cms/markdown";
import { CMS_ICONS, CmsIcon } from "@ysb/ui/icons";
import { Button, Dropdown, Field, Input, Select, Switch, Textarea } from "@ysb/ui/primitives";
import { cn } from "@/lib/cn";
import { useApi } from "@/lib/admin-api";
import { MediaField } from "./media";

export type Lang = "en" | "bn";
type Data = Record<string, unknown>;

export function LangSwitch({ value, onChange, missing }: { value: Lang; onChange: (l: Lang) => void; missing?: number }) {
  return (
    <div className="inline-flex rounded-lg border border-ink-200 bg-white p-0.5 text-[13px]" role="radiogroup" aria-label="Editing language">
      {(["en", "bn"] as const).map((l) => (
        <button key={l} type="button" role="radio" aria-checked={value === l} onClick={() => onChange(l)} className={cn("flex items-center gap-1.5 rounded-md px-2.5 py-1 transition", value === l ? "bg-ink-900 text-white" : "text-ink-600 hover:text-ink-900")}>
          {l === "en" ? "English" : <span className="font-bn">বাংলা</span>}
          {l === "bn" && !!missing && <span className={cn("rounded-full px-1.5 text-[10px] tabular-nums", value === "bn" ? "bg-white/20" : "bg-amber-100 text-amber-800")}>{missing}</span>}
        </button>
      ))}
    </div>
  );
}

/** How many Bangla translations are empty where English has text (shown on the language switch). */
export function missingBangla(fields: FieldDef[], data: Data): number {
  let n = 0;
  for (const f of fields) {
    if (f.type === "list") for (const item of (Array.isArray(data[f.key]) ? (data[f.key] as Data[]) : [])) n += missingBangla(f.fields, item);
    else if ("i18n" in f && f.i18n && typeof data[f.key] === "string" && (data[f.key] as string).trim() && !(data[`${f.key}_bn`] as string | undefined)?.trim()) n++;
  }
  return n;
}

const str = (v: unknown) => (typeof v === "string" ? v : "");

function Counter({ value, max }: { value: string; max?: number }) {
  if (!max || value.length < max * 0.8) return null;
  return <span className={cn("text-[11px] tabular-nums", value.length > max ? "text-red-600" : "text-ink-400")}>{value.length}/{max}</span>;
}

export function MarkdownInput({ value, onChange, max, rows = 10, label, bn }: { value: string; onChange: (v: string) => void; max?: number; rows?: number; label?: string; bn?: boolean }) {
  const [preview, setPreview] = useState(false);
  const id = useId();
  const wrap = (before: string, after = before, placeholder = "text") => {
    const el = document.getElementById(id) as HTMLTextAreaElement | null;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const sel = value.slice(s, e) || placeholder;
    const next = value.slice(0, s) + before + sel + after + value.slice(e);
    onChange(next);
    requestAnimationFrame(() => (el.focus(), el.setSelectionRange(s + before.length, s + before.length + sel.length)));
  };
  const line = (prefix: string) => {
    const el = document.getElementById(id) as HTMLTextAreaElement | null;
    if (!el) return;
    const s = value.lastIndexOf("\n", el.selectionStart - 1) + 1;
    onChange(value.slice(0, s) + prefix + value.slice(s));
    requestAnimationFrame(() => el.focus());
  };
  const tools: [React.ElementType, string, () => void][] = [
    [Heading2, "Heading", () => line("## ")],
    [Bold, "Bold", () => wrap("**")],
    [Italic, "Italic", () => wrap("_")],
    [Link2, "Link", () => wrap("[", "](https://)", "link text")],
    [List, "Bulleted list", () => line("- ")],
    [ListOrdered, "Numbered list", () => line("1. ")],
  ];
  return (
    <div className="overflow-hidden rounded-[var(--radius-input,10px)] border border-ink-200 bg-white focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
      <div className="flex items-center gap-0.5 border-b border-ink-100 bg-ink-50/60 px-1.5 py-1">
        {tools.map(([I, t, fn]) => (
          <button key={t} type="button" title={t} aria-label={t} onClick={fn} disabled={preview} className="rounded p-1.5 text-ink-500 hover:bg-white hover:text-ink-900 disabled:opacity-40">
            <I className="size-4" />
          </button>
        ))}
        <span className="flex-1" />
        <Counter value={value} max={max} />
        <button type="button" onClick={() => setPreview((p) => !p)} className={cn("ml-2 flex items-center gap-1 rounded px-2 py-1 text-xs", preview ? "bg-ink-900 text-white" : "text-ink-600 hover:bg-white")}>
          <Eye className="size-3.5" /> Preview
        </button>
      </div>
      {preview ? (
        <div className={cn("prose-ysb min-h-40 px-4 py-3 text-[15px]", bn && "font-bn")} dangerouslySetInnerHTML={{ __html: renderMarkdown(value) || '<p style="color:#94a3b8">Nothing to preview.</p>' }} />
      ) : (
        <textarea id={id} aria-label={label} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} className={cn("block w-full resize-y border-0 px-3 py-2.5 font-mono text-[13px] leading-relaxed outline-none", bn && "font-bn text-[15px]")} />
      )}
    </div>
  );
}

function IconPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Dropdown
      align="left"
      className="w-[292px] p-2"
      trigger={
        <button type="button" className="flex h-10 w-full items-center gap-2 rounded-[10px] border border-ink-200 bg-white px-3 text-sm hover:border-ink-300">
          {value && value in CMS_ICONS ? <CmsIcon name={value} className="size-4 text-brand-700" /> : <span className="size-4 rounded border border-dashed border-ink-300" />}
          <span className="flex-1 text-left">{value || "No icon"}</span>
          <ChevronDown className="size-4 text-ink-400" />
        </button>
      }
    >
      {(close) => (
        <div className="grid grid-cols-8 gap-1">
          {ICONS.map((n) => (
            <button key={n} type="button" title={n} aria-label={n} onClick={() => (onChange(n), close())} className={cn("flex size-8 items-center justify-center rounded-md hover:bg-ink-100", value === n && "bg-brand-50 text-brand-700 ring-1 ring-brand-200")}>
              <CmsIcon name={n} className="size-4" />
            </button>
          ))}
          <button type="button" onClick={() => (onChange(""), close())} className="col-span-8 mt-1 rounded-md py-1.5 text-xs text-ink-500 hover:bg-ink-100">No icon</button>
        </div>
      )}
    </Dropdown>
  );
}

function BlockSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const blocks = useApi<{ id: string; name: string; type: string }[]>("/admin/cms/blocks");
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Choose a block…</option>
      {(blocks.data ?? []).map((b) => (
        <option key={b.id} value={b.id}>{b.name}</option>
      ))}
    </Select>
  );
}

function ListField({ f, value, onChange, lang }: { f: Extract<FieldDef, { type: "list" }>; value: Data[]; onChange: (v: Data[]) => void; lang: Lang }) {
  const [open, setOpen] = useState<number | null>(value.length ? 0 : null);
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
    setOpen(j);
  };
  const first = f.fields.find((x) => x.type === "text" || x.type === "textarea");
  const title = (item: Data, i: number) => str(item[first?.key ?? ""]) || `${f.itemLabel} ${i + 1}`;
  return (
    <div className="space-y-2">
      {value.map((item, i) => (
        <div key={i} className={cn("rounded-xl border bg-white transition", open === i ? "border-ink-300 shadow-sm" : "border-ink-200")}>
          <div className="flex items-center gap-1 px-3 py-2">
            <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}>
              <ChevronDown className={cn("size-4 shrink-0 text-ink-400 transition", open !== i && "-rotate-90")} />
              {typeof item.icon === "string" && item.icon && <CmsIcon name={item.icon} className="size-4 text-brand-700" />}
              <span className="truncate font-medium">{title(item, i)}</span>
            </button>
            <button type="button" className="rounded p-1 text-ink-400 hover:bg-ink-100 hover:text-ink-700 disabled:opacity-30" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${title(item, i)} up`}><ArrowUp className="size-3.5" /></button>
            <button type="button" className="rounded p-1 text-ink-400 hover:bg-ink-100 hover:text-ink-700 disabled:opacity-30" onClick={() => move(i, 1)} disabled={i === value.length - 1} aria-label={`Move ${title(item, i)} down`}><ArrowDown className="size-3.5" /></button>
            <button type="button" className="rounded p-1 text-ink-400 hover:bg-ink-100 hover:text-ink-700 disabled:opacity-30" onClick={() => value.length < f.max && (onChange([...value.slice(0, i + 1), structuredClone(item), ...value.slice(i + 1)]), setOpen(i + 1))} disabled={value.length >= f.max} aria-label={`Duplicate ${title(item, i)}`}><Copy className="size-3.5" /></button>
            <button type="button" className="rounded p-1 text-ink-400 hover:bg-red-50 hover:text-red-700" onClick={() => (onChange(value.filter((_, j) => j !== i)), setOpen(null))} aria-label={`Remove ${title(item, i)}`}><Trash2 className="size-3.5" /></button>
          </div>
          {open === i && (
            <div className="space-y-4 border-t border-ink-100 px-4 py-4">
              <FieldsForm fields={f.fields} data={item} onChange={(d) => onChange(value.map((x, j) => (j === i ? d : x)))} lang={lang} />
            </div>
          )}
        </div>
      ))}
      <Button type="button" size="sm" variant="outline" disabled={value.length >= f.max} onClick={() => (onChange([...value, {}]), setOpen(value.length))}>
        <Plus className="size-4" /> Add {f.itemLabel.toLowerCase()}
      </Button>
      {value.length >= f.max && <p className="text-xs text-ink-500">Up to {f.max}.</p>}
    </div>
  );
}

function OneField({ f, data, onChange, lang }: { f: FieldDef; data: Data; onChange: (d: Data) => void; lang: Lang }) {
  const bn = lang === "bn" && "i18n" in f && !!f.i18n;
  const key = bn ? `${f.key}_bn` : f.key;
  const set = (v: unknown) => onChange({ ...data, [key]: v });
  const v = data[key];
  const label = bn ? `${f.label} (বাংলা)` : f.label;
  const required = "required" in f && f.required && !bn;
  const help = "help" in f ? f.help : undefined;
  const english = bn ? str(data[f.key]) : "";
  const hint = bn ? (english ? `English: ${english.length > 90 ? english.slice(0, 90) + "…" : english}` : "Leave empty to show the English text.") : help;
  let control: ReactNode;
  switch (f.type) {
    case "text":
    case "url":
      control = <Input value={str(v)} onChange={(e) => set(e.target.value)} maxLength={f.type === "text" ? f.max : 500} placeholder={f.type === "url" ? "https://… or /page/" : "placeholder" in f ? f.placeholder : undefined} className={cn(bn && "font-bn")} inputMode={f.type === "url" ? "url" : undefined} />;
      break;
    case "textarea":
      control = <Textarea rows={3} value={str(v)} onChange={(e) => set(e.target.value)} maxLength={f.max} className={cn(bn && "font-bn")} />;
      break;
    case "markdown":
      return (
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-ink-700">{label}{required && <span className="ml-0.5 text-red-600">*</span>}</p>
          <MarkdownInput value={str(v)} onChange={set} max={f.max} label={label} bn={bn} />
          {hint && <p className="text-xs text-ink-500">{hint}</p>}
        </div>
      );
    case "icon":
      return (
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-ink-700">{label}</p>
          <IconPicker value={str(v)} onChange={set} />
        </div>
      );
    case "select":
      control = (
        <Select value={str(v) || f.options[0]?.value} onChange={(e) => set(e.target.value)}>
          {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
      );
      break;
    case "number":
      control = <Input type="number" min={f.min} max={f.max} value={typeof v === "number" ? v : ""} onChange={(e) => set(e.target.value === "" ? undefined : Math.max(f.min, Math.min(f.max, Number(e.target.value))))} className="w-32" />;
      break;
    case "boolean":
      return <Switch checked={v === true} onChange={set} label={f.label} description={help} />;
    case "media":
      return (
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-ink-700">{f.label}{required && <span className="ml-0.5 text-red-600">*</span>}</p>
          <MediaField value={str(v)} onChange={set} accept={f.accept} />
          {help && <p className="text-xs text-ink-500">{help}</p>}
        </div>
      );
    case "block":
      control = <BlockSelect value={str(v)} onChange={set} />;
      break;
    case "list":
      return (
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-ink-700">{f.label}</p>
          {help && <p className="text-xs text-ink-500">{help}</p>}
          <ListField f={f} value={Array.isArray(data[f.key]) ? (data[f.key] as Data[]) : []} onChange={(l) => onChange({ ...data, [f.key]: l })} lang={lang} />
        </div>
      );
  }
  return (
    <Field label={label} hint={hint} required={required}>
      {control as React.ReactElement}
    </Field>
  );
}

export function FieldsForm({ fields, data, onChange, lang }: { fields: FieldDef[]; data: Data; onChange: (d: Data) => void; lang: Lang }) {
  return (
    <>
      {fields.map((f) => (
        <OneField key={f.key} f={f} data={data} onChange={onChange} lang={lang} />
      ))}
    </>
  );
}
