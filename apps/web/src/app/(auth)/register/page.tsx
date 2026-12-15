"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { todayISO } from "@ysb/shared";
import { actions } from "@/lib/store";
import { Alert, Button, Checkbox, Field, Input } from "@/components/ui/primitives";

const ageOf = (dob: string) => Math.floor((Date.parse(todayISO()) - Date.parse(dob)) / (365.25 * 86400000));
export default function Register() {
  const router = useRouter();
  const [f, setF] = useState({ name: "", email: "", pw: "", dob: "", guardian: "", terms: false });
  const [e, setE] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [formErr, setFormErr] = useState("");
  const age = f.dob ? ageOf(f.dob) : null;
  const minor = age !== null && age < 18;
  const strength = [/.{8,}/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(f.pw)).length;
  return (
    <div className="w-full max-w-md">
      <h1 className="text-3xl font-semibold tracking-tight">Join YSB</h1>
      <p className="mt-2 text-ink-500">Free for young people across Bangladesh. Already a member? <Link href="/login" className="font-medium text-brand-700 hover:underline">Log in</Link></p>
      <form
        noValidate
        className="mt-8 space-y-4"
        onSubmit={async (ev) => {
          ev.preventDefault();
          if (busy) return;
          const errs: Record<string, string> = {
            name: f.name.trim().length < 2 ? "Enter your full name" : "",
            email: /^\S+@\S+\.\S+$/.test(f.email) ? "" : "Enter a valid email",
            pw: f.pw.length < 8 ? "Use at least 8 characters" : "",
            dob: !f.dob ? "Date of birth is required" : age! < 13 ? "Members must be 13 or older" : "",
            guardian: minor && !/^\S+@\S+\.\S+$/.test(f.guardian) ? "A parent or guardian email is required for members under 18" : "",
            terms: f.terms ? "" : "Please accept the terms",
          };
          setE(errs);
          if (Object.values(errs).some(Boolean)) return;
          setBusy(true);
          const r = await actions.register({ name: f.name.trim(), email: f.email.trim().toLowerCase(), password: f.pw, dateOfBirth: f.dob, guardianEmail: minor ? f.guardian.trim().toLowerCase() : undefined, acceptTerms: true });
          setBusy(false);
          if (!r.ok) {
            const fe = r.fields ?? {};
            setE({ name: fe.name ?? "", email: fe.email ?? "", pw: fe.password ?? "", dob: fe.dateOfBirth ?? "", guardian: fe.guardianEmail ?? "", terms: fe.acceptTerms ?? "" });
            return setFormErr(r.error);
          }
          setFormErr("");
          try {
            sessionStorage.setItem("ysb-reg", JSON.stringify({ name: f.name, minor }));
          } catch {}
          router.push("/onboarding");
        }}
      >
        {formErr && <Alert tone="error">{formErr}</Alert>}
        <Field label="Full name" required error={e.name}><Input value={f.name} onChange={(x) => setF({ ...f, name: x.target.value })} aria-invalid={!!e.name} autoComplete="name" /></Field>
        <Field label="Email" required error={e.email}><Input type="email" value={f.email} onChange={(x) => setF({ ...f, email: x.target.value })} aria-invalid={!!e.email} autoComplete="email" /></Field>
        <Field label="Password" required error={e.pw} hint="8+ characters. Mix upper case, numbers and symbols for a stronger password.">
          <Input type="password" value={f.pw} onChange={(x) => setF({ ...f, pw: x.target.value })} aria-invalid={!!e.pw} autoComplete="new-password" />
          <div className="mt-2 flex gap-1">{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1 flex-1 rounded-full ${i < strength ? (strength > 2 ? "bg-brand-600" : "bg-amber-500") : "bg-ink-200"}`} />)}</div>
        </Field>
        <Field label="Date of birth" required error={e.dob} hint="Used to apply age-appropriate privacy settings. Never shown publicly."><Input type="date" value={f.dob} max={todayISO()} onChange={(x) => setF({ ...f, dob: x.target.value })} aria-invalid={!!e.dob} /></Field>
        {minor && (
          <>
            <Alert tone="info" title="You're under 18">Your profile will be private by default, adults can't message you directly, and in-person events need guardian consent.</Alert>
            <Field label="Parent or guardian email" required error={e.guardian} hint="We'll email them a link to confirm consent."><Input type="email" value={f.guardian} onChange={(x) => setF({ ...f, guardian: x.target.value })} aria-invalid={!!e.guardian} /></Field>
          </>
        )}
        <Checkbox checked={f.terms} onChange={(v) => setF({ ...f, terms: v })} label={<>I agree to the <Link href="/policies/terms" className="text-brand-700 underline">Terms</Link>, <Link href="/policies/code-of-conduct" className="text-brand-700 underline">Code of Conduct</Link> and <Link href="/policies/privacy" className="text-brand-700 underline">Privacy Policy</Link>.</>} />
        {e.terms && <p className="text-xs text-red-600">{e.terms}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>Create account</Button>
        <p className="text-center text-xs text-ink-500">We&apos;ll email you a link to confirm your address.</p>
      </form>
    </div>
  );
}
