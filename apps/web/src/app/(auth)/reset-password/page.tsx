"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { actions } from "@/lib/store";
import { Alert, Button, Field, Input } from "@/components/ui/primitives";

function Inner() {
  const token = useSearchParams().get("token") ?? "";
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  if (done)
    return (
      <div>
        <CheckCircle2 className="size-10 text-brand-600" />
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Password updated</h1>
        <p className="mt-2 text-ink-500">For your security, you&apos;ve been signed out on all devices.</p>
        <Button href="/login" className="mt-6">Log in</Button>
      </div>
    );
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (pw.length < 8) return setErr("Use at least 8 characters");
        if (pw !== pw2) return setErr("Passwords don't match");
        setBusy(true);
        const r = await actions.resetPassword(token, pw);
        setBusy(false);
        if (!r.ok) return setErr(r.error);
        setDone(true);
      }}
    >
      <div><h1 className="text-2xl font-semibold tracking-tight">Choose a new password</h1><p className="mt-2 text-ink-500">Use 8 or more characters.</p></div>
      {!token && <Alert tone="error">This reset link is incomplete. Request a new one from the <Link href="/forgot-password" className="underline">forgot password</Link> page.</Alert>}
      {err && <Alert tone="error">{err}</Alert>}
      <Field label="New password"><Input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
      <Field label="Confirm new password"><Input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></Field>
      <Button type="submit" size="lg" className="w-full" disabled={!token || busy}>Update password</Button>
    </form>
  );
}

export default function ResetPassword() {
  return (
    <div className="w-full max-w-md">
      <Suspense>
        <Inner />
      </Suspense>
    </div>
  );
}
