"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Undo2 } from "lucide-react";
import { formatDate } from "@ysb/shared";
import { ApiClientError } from "@/lib/api";
import { accountActions, useDeletionStatus } from "@/lib/admin-api";
import { toast } from "@/lib/store";
import { Alert, Button, Field, Input, Modal } from "../ui/primitives";

/** Delete-account control for Settings → Data: 30-day grace period, cancellable until then. */
export function DeleteAccount() {
  const router = useRouter();
  const q = useDeletionStatus();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [typed, setTyped] = useState("");
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const scheduled = q.data?.scheduledFor ?? null;

  if (scheduled)
    return (
      <Alert tone="warning" title={`Your account will be deleted on ${formatDate(scheduled)}`} className="animate-rise">
        <p>Until then you can keep using YSB and change your mind.</p>
        <Button
          size="sm"
          variant="outline"
          className="mt-3"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await accountActions.cancelDeletion();
              toast("Deletion cancelled", "Your account stays as it is.");
              await q.reload();
            } catch (e) {
              toast("Couldn't cancel", e instanceof Error ? e.message : "Please try again.", "error");
            } finally {
              setBusy(false);
            }
          }}
        >
          <Undo2 className="size-4" /> Keep my account
        </Button>
      </Alert>
    );

  return (
    <>
      <Button variant="ghost" className="text-red-600" onClick={() => setOpen(true)}><Trash2 className="size-4" /> Delete my account</Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        size="sm"
        title="Delete your account?"
        description="Your profile, connections and businesses you founded alone are removed after 30 days. You can cancel any time before then."
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={busy || typed !== "DELETE" || !password}
              onClick={async () => {
                setBusy(true);
                setErr(undefined);
                try {
                  const r = await accountActions.requestDeletion(password);
                  setOpen(false);
                  setPassword("");
                  setTyped("");
                  toast("Deletion scheduled", `Your account will be deleted on ${formatDate(r.scheduledFor)}. We've emailed you a confirmation.`);
                  await q.reload();
                  router.refresh();
                } catch (e) {
                  setErr(e instanceof ApiClientError ? (e.fields?.password ?? e.message) : "Something went wrong. Please try again.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Schedule deletion
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Your password" error={err}><Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          <Field label='Type "DELETE" to confirm'><Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" /></Field>
          <p className="text-xs text-ink-500">Event attendance and mentorship history stay as anonymous records so other members&apos; history remains accurate. Audit entries are kept as the law requires.</p>
        </div>
      </Modal>
    </>
  );
}
