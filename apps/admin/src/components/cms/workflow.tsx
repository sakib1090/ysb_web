"use client";
/**
 * Publishing controls shared by pages, news and stories. Which buttons appear comes from the same transition()
 * the server runs (@ysb/core/cms/workflow), so the UI never offers a step the server would refuse.
 */
import { useState } from "react";
import { CalendarClock, CheckCircle2, ExternalLink, History, RotateCcw, Send, Undo2, Archive, EyeOff, Upload, ArchiveRestore } from "lucide-react";
import { WORKFLOW_LABELS, type Workflow } from "@ysb/shared";
import { transition, type WfAction } from "@ysb/core/cms/workflow";
import { Alert, Button, ConfirmDialog, Field, Input, Modal, Skeleton, Textarea } from "@ysb/ui/primitives";
import { api } from "@/lib/api";
import { useApi } from "@/lib/admin-api";
import { useCan } from "@/lib/session";
import { toast } from "@/lib/store";
import { cn } from "@/lib/cn";
import { WorkflowBadge } from "../badges";

export type WfInfo = { workflow: Workflow; live: boolean; pendingChanges: boolean; reviewNote: string | null; scheduledAt: string | null; publishedAt: string | null; requireApproval: boolean };

const dhaka = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const STATE_TEXT: Record<Workflow, string> = {
  draft: "Only staff can see these changes.",
  in_review: "Waiting for a reviewer.",
  approved: "Approved and ready to publish.",
  scheduled: "Will go live automatically.",
  published: "Visitors see this version.",
  archived: "Not on the website. Restore it to edit.",
};

export function WorkflowPanel({ info, dirty, onAction, saving, className }: { info: WfInfo; dirty: boolean; onAction: (a: Exclude<WfAction, "save">, extra?: { note?: string; at?: string }) => Promise<void>; saving?: boolean; className?: string }) {
  const can = useCan();
  const perms = { edit: can("content.edit"), review: can("content.review"), publish: can("content.publish") };
  const ok = (a: WfAction) => transition({ workflow: info.workflow, live: info.live, hasDraft: info.pendingChanges || !info.live }, a, perms, info.requireApproval).ok;
  const [ret, setRet] = useState(false);
  const [note, setNote] = useState("");
  const [sched, setSched] = useState(false);
  const [at, setAt] = useState("");
  const [confirm, setConfirm] = useState<"unpublish" | "archive" | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (a: Exclude<WfAction, "save">, extra?: { note?: string; at?: string }) => {
    setBusy(true);
    try {
      await onAction(a, extra);
    } finally {
      setBusy(false);
    }
  };
  const disabled = busy || saving || dirty;
  return (
    <div className={cn("rounded-[var(--radius-card)] border border-ink-200 bg-white p-4", className)}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-400">Status</p>
          <div className="mt-1.5"><WorkflowBadge workflow={info.workflow} live={info.live} pending={info.pendingChanges} /></div>
        </div>
      </div>
      <p className="mt-2 text-sm text-ink-500">
        {info.workflow === "scheduled" && info.scheduledAt ? `Goes live ${dhaka(info.scheduledAt)} (Bangladesh time).` : STATE_TEXT[info.workflow]}
        {info.live && info.publishedAt && info.workflow !== "published" && <> The published version from {dhaka(info.publishedAt)} stays live until then.</>}
      </p>
      {info.reviewNote && info.workflow === "draft" && (
        <Alert tone="warning" title="Reviewer's note" className="mt-3">{info.reviewNote}</Alert>
      )}
      {dirty && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">Save your changes first.</p>}
      <div className="mt-4 grid gap-2">
        {ok("submit") && <Button onClick={() => void run("submit")} disabled={disabled}><Send className="size-4" /> Submit for review</Button>}
        {ok("approve") && <Button onClick={() => void run("approve")} disabled={disabled}><CheckCircle2 className="size-4" /> Approve</Button>}
        {ok("publish") && (
          <Button onClick={() => void run("publish")} disabled={disabled} variant={ok("submit") ? "outline" : "primary"}>
            <Upload className="size-4" /> {info.live ? "Publish changes" : "Publish"}
          </Button>
        )}
        {ok("schedule") && info.workflow !== "scheduled" && <Button variant="outline" onClick={() => setSched(true)} disabled={disabled}><CalendarClock className="size-4" /> Schedule…</Button>}
        {ok("return") && <Button variant="outline" onClick={() => setRet(true)} disabled={disabled}><Undo2 className="size-4" /> {info.workflow === "approved" ? "Withdraw approval" : "Return for changes"}</Button>}
        {ok("restore") && <Button variant="outline" onClick={() => void run("restore")} disabled={busy}><ArchiveRestore className="size-4" /> Restore</Button>}
        {!ok("submit") && !ok("approve") && !ok("publish") && !ok("restore") && info.workflow !== "published" && (
          <p className="text-xs text-ink-500">{info.workflow === "in_review" ? "A reviewer will approve or return it." : info.workflow === "approved" ? "Someone with Publish permission can now publish it." : "Nothing to do here for your role."}</p>
        )}
      </div>
      {(ok("unpublish") || ok("archive")) && (
        <div className="mt-3 flex gap-1 border-t border-ink-100 pt-3">
          {ok("unpublish") && <Button size="sm" variant="ghost" onClick={() => setConfirm("unpublish")} disabled={busy}><EyeOff className="size-4" /> Unpublish</Button>}
          {ok("archive") && <Button size="sm" variant="ghost" onClick={() => setConfirm("archive")} disabled={busy}><Archive className="size-4" /> Archive</Button>}
        </div>
      )}
      <Modal open={ret} onClose={() => setRet(false)} title="Return for changes" description="The author sees your note above their draft." footer={<><Button variant="ghost" onClick={() => setRet(false)}>Cancel</Button><Button disabled={!note.trim()} onClick={() => void run("return", { note: note.trim() }).then(() => (setRet(false), setNote("")))}>Return</Button></>}>
        <Field label="What needs to change?" required><Textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} autoFocus /></Field>
      </Modal>
      <Modal open={sched} onClose={() => setSched(false)} title="Schedule publishing" description="Times are Bangladesh time (UTC+6). The change goes live within a minute of this time." footer={<><Button variant="ghost" onClick={() => setSched(false)}>Cancel</Button><Button disabled={!at} onClick={() => void run("schedule", { at: `${at}:00+06:00` }).then(() => setSched(false))}>Schedule</Button></>}>
        <Field label="Publish at"><Input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} /></Field>
      </Modal>
      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={() => confirm && void run(confirm)}
        title={confirm === "archive" ? "Archive this?" : "Take this off the website?"}
        body={confirm === "archive" ? "It disappears from the website and lists. You can restore it later." : "Visitors will get a 'not found' page. The content is kept as a draft."}
        confirmLabel={confirm === "archive" ? "Archive" : "Unpublish"}
        danger
      />
    </div>
  );
}

export function PreviewButton({ path, disabled }: { path: string; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  const open = async () => {
    // Open the tab first (popup blockers), then point it at the signed link.
    const w = window.open("about:blank", "_blank");
    setBusy(true);
    try {
      const { url } = await api<{ url: string }>("POST", path);
      if (w) {
        w.opener = null;
        w.location.href = url;
      } else window.location.assign(url);
    } catch (e) {
      w?.close();
      toast("Couldn't make a preview link", e instanceof Error ? e.message : undefined, "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button variant="outline" onClick={() => void open()} disabled={busy || disabled} title={disabled ? "Save first: previews show the saved draft" : "Opens the saved draft on the website for 30 minutes"}>
      <ExternalLink className="size-4" /> Preview
    </Button>
  );
}

type Rev = { id: string; version: number; title: string; reason: string; by: string; at: string };
const REASON: Record<string, string> = { save: "Replaced by a later edit", publish: "Replaced when published", before_restore: "Saved before a restore" };

export function RevisionsButton({ path, onRestored }: { path: string; onRestored: () => void }) {
  const can = useCan();
  const [open, setOpen] = useState(false);
  const list = useApi<Rev[]>(open ? path : null);
  const [restore, setRestore] = useState<Rev | null>(null);
  const doRestore = async () => {
    if (!restore) return;
    try {
      await api("POST", `/admin/cms/revisions/${restore.id}/restore`);
      toast(`Version ${restore.version} restored as a draft`, "Review it, then publish when ready.");
      setOpen(false);
      onRestored();
    } catch (e) {
      toast("Couldn't restore", e instanceof Error ? e.message : undefined, "error");
    }
  };
  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)}><History className="size-4" /> History</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Version history" description="A version is kept every time this is saved over or published. Restoring makes a new draft; nothing goes live until it's published." footer={<Button variant="ghost" onClick={() => setOpen(false)}>Close</Button>}>
        {!list.data ? (
          <div className="space-y-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : !list.data.length ? (
          <p className="py-6 text-center text-sm text-ink-500">No earlier versions yet.</p>
        ) : (
          <ol className="max-h-[50vh] divide-y divide-ink-100 overflow-y-auto">
            {list.data.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2.5">
                <span className="w-10 text-xs tabular-nums text-ink-400">v{r.version}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{r.title}</p>
                  <p className="text-xs text-ink-500">{REASON[r.reason] ?? r.reason} · {r.by} · {dhaka(r.at)}</p>
                </div>
                {can("content.edit") && <Button size="sm" variant="outline" onClick={() => setRestore(r)}><RotateCcw className="size-3.5" /> Restore</Button>}
              </li>
            ))}
          </ol>
        )}
      </Modal>
      <ConfirmDialog open={!!restore} onClose={() => setRestore(null)} onConfirm={() => void doRestore()} title={`Restore version ${restore?.version}?`} body="Your current draft is saved in the history first, so nothing is lost." confirmLabel="Restore" />
    </>
  );
}

export { WORKFLOW_LABELS, dhaka };
