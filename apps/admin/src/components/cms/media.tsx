"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { FileText, ImagePlus, Replace, Search, Trash2, Upload, Check, Copy } from "lucide-react";
import { Alert, Badge, Button, ConfirmDialog, EmptyState, Field, Input, Modal, Select, Skeleton, Textarea } from "@ysb/ui/primitives";
import { cn } from "@/lib/cn";
import { api, ApiClientError, putFile } from "@/lib/api";
import { useApi } from "@/lib/admin-api";
import { useCan, useSession } from "@/lib/session";
import { toast } from "@/lib/store";
import { PageHeader } from "../shell";

export type Media = {
  id: string; url: string; kind: "image" | "document"; name: string; alt: string; caption: string; category: string; width: number | null; height: number | null;
  size: number; type: string; uploadedBy: string; uploadedById: string; createdAt: string; updatedAt: string;
};
type MediaList = { items: Media[]; categories: string[] };

const ACCEPT = { image: "image/jpeg,image/png,image/webp", document: "application/pdf", any: "image/jpeg,image/png,image/webp,application/pdf" } as const;
const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function dimensions(file: File): Promise<{ width?: number; height?: number }> {
  if (!file.type.startsWith("image/")) return Promise.resolve({});
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => (resolve({ width: img.naturalWidth, height: img.naturalHeight }), URL.revokeObjectURL(url));
    img.onerror = () => (resolve({}), URL.revokeObjectURL(url));
    img.src = url;
  });
}

/** Signed upload straight to storage, then the server checks the bytes and adds the file to the library. */
export async function uploadMedia(file: File, meta: { alt: string; caption?: string; category?: string }, onProgress?: (p: number) => void) {
  const start = await api<{ file: { id: string }; upload: { url: string; headers: Record<string, string> } }>("POST", "/admin/cms/media/upload", { name: file.name, type: file.type, size: file.size });
  await putFile(start.upload, file, onProgress);
  const dims = await dimensions(file);
  return api<Media>("POST", "/admin/cms/media/finish", { fileId: start.file.id, ...meta, ...dims });
}

export function Thumb({ m, className }: { m: Pick<Media, "url" | "kind" | "alt" | "name">; className?: string }) {
  if (m.kind === "document")
    return (
      <div className={cn("flex flex-col items-center justify-center gap-1 bg-ink-50 text-ink-400", className)}>
        <FileText className="size-7" />
        <span className="max-w-[90%] truncate text-[11px]">{m.name}</span>
      </div>
    );
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={m.url} alt={m.alt} loading="lazy" className={cn("bg-ink-100 object-cover", className)} />;
}

/** Upload one or more files; each image needs alt text before it can be added. */
function UploadDialog({ open, onClose, onDone, accept = "any", categories }: { open: boolean; onClose: () => void; onDone: (m: Media[]) => void; accept?: keyof typeof ACCEPT; categories: string[] }) {
  type Row = { file: File; preview: string | null; alt: string; caption: string; progress: number; error?: string; done?: Media };
  const [rows, setRows] = useState<Row[]>([]);
  const [category, setCategory] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) {
      rows.forEach((r) => r.preview && URL.revokeObjectURL(r.preview));
      setRows([]);
      setBusy(false);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (files: FileList | null) => {
    if (!files) return;
    const add = [...files].slice(0, 12).map((file) => ({ file, preview: file.type.startsWith("image/") ? URL.createObjectURL(file) : null, alt: "", caption: "", progress: 0 }));
    setRows((r) => [...r, ...add].slice(0, 12));
  };
  const set = (i: number, patch: Partial<Row>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const missingAlt = rows.some((r) => !r.done && r.file.type.startsWith("image/") && !r.alt.trim());
  const start = async () => {
    setBusy(true);
    const done: Media[] = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (r.done) continue;
      try {
        const m = await uploadMedia(r.file, { alt: r.alt.trim(), caption: r.caption.trim() || undefined, category: category.trim() || undefined }, (p) => set(i, { progress: p }));
        set(i, { done: m, progress: 1, error: undefined });
        done.push(m);
      } catch (e) {
        set(i, { error: e instanceof ApiClientError ? e.message : "Upload failed." });
      }
    }
    setBusy(false);
    if (done.length) {
      toast(done.length === 1 ? "File added to the library" : `${done.length} files added to the library`);
      onDone(done);
    }
  };
  return (
    <Modal
      open={open}
      onClose={() => !busy && onClose()}
      title="Upload to the Media library"
      description="JPEG, PNG or WebP images up to 8 MB, and PDF documents up to 8 MB. Files are checked before they're added."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Close</Button>
          <Button onClick={() => void start()} disabled={busy || !rows.some((r) => !r.done) || missingAlt}>
            <Upload className="size-4" /> {busy ? "Uploading…" : "Upload"}
          </Button>
        </>
      }
    >
      <input ref={input} type="file" accept={ACCEPT[accept]} multiple hidden onChange={(e) => (pick(e.target.files), (e.target.value = ""))} />
      {!rows.length ? (
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => (e.preventDefault(), pick(e.dataTransfer.files))}
          className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-ink-200 py-12 text-sm text-ink-500 transition hover:border-brand-300 hover:bg-brand-50/40"
        >
          <ImagePlus className="size-7 text-ink-400" />
          <span><span className="font-medium text-brand-700">Choose files</span> or drop them here</span>
        </button>
      ) : (
        <div className="space-y-3">
          {rows.map((r, i) => (
            <div key={i} className="flex gap-4 rounded-xl border border-ink-200 p-3">
              <div className="relative size-20 shrink-0 overflow-hidden rounded-lg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {r.preview ? <img src={r.preview} alt="" className="size-full object-cover" /> : <div className="flex size-full items-center justify-center bg-ink-50"><FileText className="size-6 text-ink-400" /></div>}
                {r.done && <span className="absolute inset-0 flex items-center justify-center bg-brand-700/70 text-white"><Check className="size-6" /></span>}
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <p className="truncate text-sm font-medium">{r.file.name} <span className="font-normal text-ink-400">· {kb(r.file.size)}</span></p>
                {r.preview && (
                  <Input placeholder="Alt text: describe what the image shows (required)" value={r.alt} onChange={(e) => set(i, { alt: e.target.value })} disabled={!!r.done || busy} aria-label={`Alt text for ${r.file.name}`} maxLength={200} />
                )}
                <Input placeholder="Caption (optional)" value={r.caption} onChange={(e) => set(i, { caption: e.target.value })} disabled={!!r.done || busy} aria-label={`Caption for ${r.file.name}`} maxLength={300} />
                {busy && !r.done && !r.error && <div className="h-1 overflow-hidden rounded bg-ink-100"><div className="h-1 bg-brand-600 transition-all" style={{ width: `${Math.round(r.progress * 100)}%` }} /></div>}
                {r.error && <p className="text-xs text-red-700">{r.error}</p>}
              </div>
            </div>
          ))}
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Category (optional)" hint="Galleries show photos by category.">
              <Input list="media-categories" value={category} onChange={(e) => setCategory(e.target.value)} maxLength={60} disabled={busy} />
            </Field>
            <datalist id="media-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
            <Button variant="outline" onClick={() => input.current?.click()} disabled={busy || rows.length >= 12}>Add more</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function useMedia(kind?: "image" | "document") {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  const params = new URLSearchParams({ ...(debounced ? { q: debounced } : {}), ...(category ? { category } : {}), ...(kind ? { kind } : {}) });
  const list = useApi<MediaList>(`/admin/cms/media?${params}`);
  return { list, q, setQ, category, setCategory };
}

function Filters({ m }: { m: ReturnType<typeof useMedia> }) {
  return (
    <div className="flex flex-wrap gap-2">
      <div className="relative min-w-56 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
        <Input className="pl-9" placeholder="Search by name, alt text or caption" value={m.q} onChange={(e) => m.setQ(e.target.value)} aria-label="Search media" />
      </div>
      <Select value={m.category} onChange={(e) => m.setCategory(e.target.value)} aria-label="Category" className="w-48">
        <option value="">All categories</option>
        {(m.list.data?.categories ?? []).map((c) => <option key={c}>{c}</option>)}
      </Select>
    </div>
  );
}

/** Choose a file from the library (or upload one) for an image, document or cover field. */
export function MediaPicker({ open, onClose, onPick, accept = "image" }: { open: boolean; onClose: () => void; onPick: (m: Media) => void; accept?: "image" | "document" | "any" }) {
  const can = useCan();
  const m = useMedia(accept === "any" ? undefined : accept);
  const [upload, setUpload] = useState(false);
  return (
    <>
      <Modal open={open && !upload} onClose={onClose} title={accept === "document" ? "Choose a document" : "Choose an image"} size="lg" footer={<Button variant="ghost" onClick={onClose}>Cancel</Button>}>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="flex-1"><Filters m={m} /></div>
          {can("media.upload") && <Button variant="outline" onClick={() => setUpload(true)}><Upload className="size-4" /> Upload</Button>}
        </div>
        {!m.list.data ? (
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="aspect-square" />)}</div>
        ) : !m.list.data.items.length ? (
          <EmptyState icon={ImagePlus} title="Nothing here yet" body={m.q || m.category ? "No files match these filters." : "Upload a file to use it on the website."} />
        ) : (
          <div className="grid max-h-[55vh] grid-cols-3 gap-3 overflow-y-auto pr-1 sm:grid-cols-4">
            {m.list.data.items.map((x) => (
              <button key={x.id} type="button" onClick={() => (onPick(x), onClose())} className="group overflow-hidden rounded-xl border border-ink-200 bg-white text-left transition hover:border-brand-400 hover:ring-2 hover:ring-brand-200">
                <Thumb m={x} className="aspect-square w-full" />
                <p className="truncate px-2 py-1.5 text-xs text-ink-600">{x.alt || x.name}</p>
              </button>
            ))}
          </div>
        )}
      </Modal>
      <UploadDialog open={upload} accept={accept} categories={m.list.data?.categories ?? []} onClose={() => setUpload(false)} onDone={(list) => { void m.list.reload(); setUpload(false); if (list.length === 1) { onPick(list[0]); onClose(); } }} />
    </>
  );
}

/** Small preview of a chosen media item (by id), with change and remove. */
export function MediaField({ value, onChange, accept = "image" }: { value: string; onChange: (id: string) => void; accept?: "image" | "document" | "any" }) {
  const [open, setOpen] = useState(false);
  const item = useApi<Media & { usedOn: string[] }>(value ? `/admin/cms/media/${value}` : null);
  const m = value ? item.data : null;
  return (
    <div className="flex items-center gap-3">
      <div className="size-16 shrink-0 overflow-hidden rounded-lg border border-ink-200">
        {m ? <Thumb m={m} className="size-full" /> : <div className="flex size-full items-center justify-center bg-ink-50 text-ink-300">{accept === "document" ? <FileText className="size-5" /> : <ImagePlus className="size-5" />}</div>}
      </div>
      <div className="min-w-0 flex-1 text-sm">
        {value && item.error ? <p className="text-red-700">This file is no longer in the library.</p> : m ? <p className="truncate">{m.alt || m.name}</p> : <p className="text-ink-500">Nothing chosen</p>}
        <div className="mt-1 flex gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>{value ? "Change" : "Choose"}</Button>
          {value && <Button type="button" size="sm" variant="ghost" onClick={() => onChange("")}>Remove</Button>}
        </div>
      </div>
      <MediaPicker open={open} onClose={() => setOpen(false)} accept={accept} onPick={(x) => onChange(x.id)} />
    </div>
  );
}

function Details({ id, onClose, onChanged, categories }: { id: string | null; onClose: () => void; onChanged: () => void; categories: string[] }) {
  const can = useCan();
  const me = useSession();
  const d = useApi<Media & { usedOn: string[] }>(id ? `/admin/cms/media/${id}` : null);
  const [form, setForm] = useState({ alt: "", caption: "", category: "" });
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const replaceInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (d.data) setForm({ alt: d.data.alt, caption: d.data.caption, category: d.data.category });
  }, [d.data]);
  if (!id) return null;
  const x = d.data;
  const mine = x?.uploadedById === me.id;
  const editable = can("media.manage") || (mine && can("media.upload"));
  const save = async () => {
    setBusy(true);
    try {
      await api("PATCH", `/admin/cms/media/${id}`, form);
      toast("Details saved");
      onChanged();
      void d.reload();
    } catch (e) {
      toast("Couldn't save", e instanceof Error ? e.message : undefined, "error");
    } finally {
      setBusy(false);
    }
  };
  const replace = async (file: File | undefined) => {
    if (!file || !x) return;
    setBusy(true);
    try {
      const start = await api<{ file: { id: string }; upload: { url: string; headers: Record<string, string> } }>("POST", "/admin/cms/media/upload", { name: file.name, type: file.type, size: file.size });
      await putFile(start.upload, file);
      await api("POST", `/admin/cms/media/${id}/replace`, { fileId: start.file.id, ...(await dimensions(file)) });
      toast("File replaced", "Every page using it now shows the new file.");
      onChanged();
      void d.reload();
    } catch (e) {
      toast("Couldn't replace the file", e instanceof Error ? e.message : undefined, "error");
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    try {
      await api("DELETE", `/admin/cms/media/${id}`);
      toast("File deleted");
      onChanged();
      onClose();
    } catch (e) {
      toast("Couldn't delete", e instanceof Error ? e.message : undefined, "error");
    }
  };
  return (
    <Modal open onClose={onClose} title={x?.name ?? "File"} size="lg" footer={editable ? <><Button variant="ghost" onClick={onClose}>Close</Button><Button onClick={() => void save()} disabled={busy || (x?.kind === "image" && !form.alt.trim())}>Save details</Button></> : <Button variant="ghost" onClick={onClose}>Close</Button>}>
      {!x ? (
        <Skeleton className="h-64" />
      ) : (
        <div className="grid gap-6 md:grid-cols-[1.1fr_1fr]">
          <div>
            <div className="overflow-hidden rounded-xl border border-ink-200"><Thumb m={x} className="max-h-80 w-full object-contain" /></div>
            <dl className="mt-3 grid grid-cols-2 gap-y-1 text-xs text-ink-500">
              <dt>Size</dt><dd>{kb(x.size)}</dd>
              {x.width && <><dt>Dimensions</dt><dd>{x.width} × {x.height}px</dd></>}
              <dt>Uploaded by</dt><dd>{x.uploadedBy}</dd>
              <dt>Uploaded</dt><dd>{new Date(x.createdAt).toLocaleDateString("en-GB")}</dd>
            </dl>
            <Button size="sm" variant="ghost" className="mt-2" onClick={() => void navigator.clipboard.writeText(x.url).then(() => toast("Address copied", "Use it in Markdown as ![alt](address)"))}><Copy className="size-4" /> Copy address</Button>
          </div>
          <div className="space-y-4">
            {x.kind === "image" && (
              <Field label="Alt text" required hint="What a screen-reader user should hear. Leave out “image of”.">
                <Textarea rows={2} value={form.alt} onChange={(e) => setForm({ ...form, alt: e.target.value })} disabled={!editable} maxLength={200} />
              </Field>
            )}
            <Field label="Caption"><Input value={form.caption} onChange={(e) => setForm({ ...form, caption: e.target.value })} disabled={!editable} maxLength={300} /></Field>
            <Field label="Category">
              <Input list="media-categories-d" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} disabled={!editable} maxLength={60} />
              <datalist id="media-categories-d">{categories.map((c) => <option key={c} value={c} />)}</datalist>
            </Field>
            <div>
              <p className="text-sm font-medium">Used on</p>
              {x.usedOn.length ? <ul className="mt-1 space-y-0.5 text-sm text-ink-600">{x.usedOn.map((u) => <li key={u}>{u}</li>)}</ul> : <p className="mt-1 text-sm text-ink-500">Not used anywhere yet.</p>}
            </div>
            {editable && (
              <div className="flex flex-wrap gap-2 border-t border-ink-100 pt-4">
                <input ref={replaceInput} type="file" hidden accept={x.kind === "image" ? ACCEPT.image : ACCEPT.document} onChange={(e) => void replace(e.target.files?.[0])} />
                <Button size="sm" variant="outline" onClick={() => replaceInput.current?.click()} disabled={busy}><Replace className="size-4" /> Replace file</Button>
                <Button size="sm" variant="ghost" className="text-red-700" onClick={() => setConfirm(true)} disabled={busy || x.usedOn.length > 0} title={x.usedOn.length ? "Remove it from the pages above first, or replace it" : undefined}><Trash2 className="size-4" /> Delete</Button>
              </div>
            )}
          </div>
        </div>
      )}
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={() => void remove()} title="Delete this file?" body="It is removed from storage and can't be recovered." confirmLabel="Delete" danger />
    </Modal>
  );
}

export function MediaLibrary() {
  const can = useCan();
  const m = useMedia();
  const [kind, setKind] = useState<"" | "image" | "document">("");
  const [upload, setUpload] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const items = useMemo(() => (m.list.data?.items ?? []).filter((x) => !kind || x.kind === kind), [m.list.data, kind]);
  return (
    <>
      <PageHeader
        title="Media library"
        description="Images and PDFs used on the website. Replacing a file updates it everywhere it's used."
        actions={can("media.upload") && <Button onClick={() => setUpload(true)}><Upload className="size-4" /> Upload</Button>}
      />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex-1"><Filters m={m} /></div>
        <div className="flex rounded-lg border border-ink-200 bg-white p-0.5 text-sm">
          {([["", "All"], ["image", "Images"], ["document", "Documents"]] as const).map(([v, l]) => (
            <button key={v} onClick={() => setKind(v)} className={cn("rounded-md px-3 py-1.5", kind === v ? "bg-ink-900 text-white" : "text-ink-600 hover:text-ink-900")}>{l}</button>
          ))}
        </div>
      </div>
      {m.list.error && !m.list.data ? (
        <Alert tone="error" title="Couldn't load the library">{m.list.error}</Alert>
      ) : !m.list.data ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">{Array.from({ length: 10 }, (_, i) => <Skeleton key={i} className="aspect-[4/3]" />)}</div>
      ) : !items.length ? (
        <EmptyState icon={ImagePlus} title={m.q || m.category || kind ? "No files match" : "The library is empty"} body={m.q || m.category || kind ? "Try different filters." : "Upload images and documents to use them on pages, news and stories."} action={can("media.upload") && !m.q ? <Button onClick={() => setUpload(true)}>Upload files</Button> : undefined} />
      ) : (
        <div className="stagger grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {items.map((x) => (
            <button key={x.id} onClick={() => setOpen(x.id)} className="group overflow-hidden rounded-xl border border-ink-200 bg-white text-left transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-pop)]">
              <Thumb m={x} className="aspect-[4/3] w-full" />
              <div className="px-3 py-2">
                <p className="truncate text-[13px] font-medium">{x.alt || x.name}</p>
                <p className="flex items-center gap-1.5 text-[11px] text-ink-500">{x.kind === "document" ? "PDF" : x.width ? `${x.width}×${x.height}` : "Image"} · {kb(x.size)}{x.category && <Badge tone="outline" className="ml-auto">{x.category}</Badge>}</p>
              </div>
            </button>
          ))}
        </div>
      )}
      <UploadDialog open={upload} onClose={() => setUpload(false)} onDone={() => (void m.list.reload(), setUpload(false))} categories={m.list.data?.categories ?? []} />
      <Details id={open} onClose={() => setOpen(null)} onChanged={() => void m.list.reload()} categories={m.list.data?.categories ?? []} />
    </>
  );
}
