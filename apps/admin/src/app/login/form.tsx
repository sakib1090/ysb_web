"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { Alert, Button, Field, Input } from "@ysb/ui/primitives";
import { api, ApiClientError } from "@/lib/api";
import { Mark } from "@/components/brand";

const WEB_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    setErr(undefined);
    try {
      await api("POST", "/auth/login", { email: email.trim().toLowerCase(), password });
      router.replace(next);
      router.refresh();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : "Couldn't sign in. Please try again.");
      setBusy(false);
    }
  };
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <main className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-sm animate-rise">
          <div className="flex items-center gap-2.5">
            <Mark size={30} />
            <span className="text-sm font-semibold tracking-tight">YSB Admin</span>
          </div>
          <h1 className="mt-10 text-[28px] font-semibold leading-tight tracking-[-0.02em]">Sign in to the Admin Panel</h1>
          <p className="mt-2 text-sm text-ink-500">For YSB staff: website editors, reviewers and administrators. You&apos;ll confirm with your authenticator app next.</p>
          <form className="mt-8 space-y-4" onSubmit={(e) => (e.preventDefault(), void submit())}>
            {err && <Alert tone="error">{err}</Alert>}
            <Field label="Email">
              <Input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
            </Field>
            <Field label="Password">
              <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            <Button type="submit" className="w-full" disabled={busy || !email || !password}>
              {busy ? "Signing in…" : "Sign in"}
            </Button>
          </form>
          <p className="mt-6 text-xs text-ink-500">
            Forgot your password? Reset it on the <a className="underline" href={`${WEB_URL}/forgot-password/`}>website</a>, then come back here.
          </p>
        </div>
      </main>
      <aside className="delta-bg relative hidden overflow-hidden bg-brand-800 lg:block" aria-hidden>
        <div className="absolute inset-x-12 bottom-12 max-w-md text-white">
          <Lock className="size-6 text-brand-300" />
          <p className="mt-5 text-2xl font-semibold leading-snug tracking-tight">Every change is reviewed, versioned and recorded in the audit log.</p>
          <p className="mt-3 text-sm text-white/65">Sessions here are separate from the website and end after 12 hours.</p>
        </div>
      </aside>
    </div>
  );
}
