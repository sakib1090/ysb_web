"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { personas, roleLabels, type Me } from "@ysb/shared";
import { actions, demoMode, toast } from "@/lib/store";
import { Alert, Avatar, Button, Field, Input } from "@/components/ui/primitives";

const landing = (me: Me) => (!me.onboarded ? "/onboarding" : "/dashboard");

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const goDemo = async (demoEmail: string) => {
    setBusy(true);
    const r = await actions.demoLogin(demoEmail);
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    toast(`Signed in as ${r.data.name}`, `${r.data.roles[0] ? roleLabels[r.data.roles[0]] : "Member"} · demo account`);
    router.push(landing(r.data));
  };
  return (
    <div className="w-full max-w-md">
      <h1 className="text-3xl font-semibold tracking-tight">Log in</h1>
      <p className="mt-2 text-ink-500">Welcome back. New here? <Link href="/register" className="font-medium text-brand-700 hover:underline">Create an account</Link></p>
      <form
        noValidate
        className="mt-8 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          if (!/^\S+@\S+\.\S+$/.test(email.trim()) || !pw) return setErr("Email or password is incorrect.");
          setBusy(true);
          const r = await actions.login(email.trim().toLowerCase(), pw);
          setBusy(false);
          if (!r.ok) return setErr(r.error || "Email or password is incorrect.");
          setErr("");
          toast(`Signed in as ${r.data.name}`);
          router.push(landing(r.data));
        }}
      >
        {err && <Alert tone="error">{err}</Alert>}
        <Field label="Email" htmlFor="email"><Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={demoMode ? "nusrat@demo.ysb" : "you@example.com"} aria-invalid={!!err} /></Field>
        <Field label="Password" htmlFor="pw">
          <div className="relative">
            <Input id="pw" type={show ? "text" : "password"} autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} aria-invalid={!!err} className="pr-10" />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-400" aria-label={show ? "Hide password" : "Show password"}>{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
          </div>
        </Field>
        <div className="flex justify-end"><Link href="/forgot-password" className="text-sm text-brand-700 hover:underline">Forgot password?</Link></div>
        <Button type="submit" size="lg" className="w-full" disabled={busy}>Log in</Button>
      </form>
      {demoMode && (
        <>
          <div className="my-8 flex items-center gap-3 text-xs text-ink-400"><span className="h-px flex-1 bg-ink-200" /> or explore with a demo account <span className="h-px flex-1 bg-ink-200" /></div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {personas.map((p) => (
              <li key={p.id}>
                <button disabled={busy} onClick={() => goDemo(p.email)} className="group flex w-full items-center gap-3 rounded-xl border border-ink-200 p-3 text-left transition hover:border-brand-600 hover:bg-brand-50/50">
                  <Avatar name={p.name} size={34} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{roleLabels[p.roles[0]]}</span>
                    <span className="block truncate text-xs text-ink-500">{p.name}{p.roles.length > 1 ? ` · +${p.roles.length - 1} role` : ""}</span>
                  </span>
                  <ArrowRight className="size-4 text-ink-300 group-hover:text-brand-700" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
