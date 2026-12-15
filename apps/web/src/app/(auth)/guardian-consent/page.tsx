"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { actions } from "@/lib/store";
import { Alert, Button, Checkbox } from "@/components/ui/primitives";

function Inner() {
  const token = useSearchParams().get("token") ?? "";
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  if (done)
    return (
      <div>
        <CheckCircle2 className="size-10 text-brand-600" />
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Thank you</h1>
        <p className="mt-2 text-ink-500">Consent recorded. You can withdraw it at any time by contacting YSB.</p>
      </div>
    );
  return (
    <div className="space-y-5">
      <ShieldCheck className="size-10 text-brand-700" />
      <h1 className="text-2xl font-semibold tracking-tight">Parent or guardian consent</h1>
      <p className="text-ink-500">A young person in your care has joined Youth Startup Bangladesh. Members under 18 have private profiles, can&apos;t be contacted directly by adults, and need your consent to register for in-person events.</p>
      {err && <Alert tone="error">{err}</Alert>}
      <Checkbox checked={agree} onChange={setAgree} label="I am their parent or guardian and I consent to their participation, including in-person YSB events." />
      <Button size="lg" className="w-full" disabled={!agree || !token} onClick={async () => { const r = await actions.guardianConsent(token); if (!r.ok) return setErr(r.error); setDone(true); }}>Give consent</Button>
    </div>
  );
}

export default function GuardianConsent() {
  return (
    <div className="w-full max-w-md">
      <Suspense>
        <Inner />
      </Suspense>
    </div>
  );
}
