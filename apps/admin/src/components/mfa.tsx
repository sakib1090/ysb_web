"use client";
import { useEffect, useState, type ReactNode } from "react";
import { Copy, Download, KeyRound, ShieldCheck, Smartphone } from "lucide-react";
import { ApiClientError } from "@/lib/api";
import { mfaActions, useMfaStatus } from "@/lib/admin-api";
import { toast } from "@/lib/store";
import { Alert, Button, Card, Field, Input, Skeleton } from "@ysb/ui/primitives";
import { SuccessCheck } from "@ysb/ui/motion";

const message = (e: unknown) => (e instanceof ApiClientError ? (e.fields?.code ?? e.fields?.password ?? e.message) : "Something went wrong. Please try again.");

/**
 * Admin step-up: admin screens render only after this session has passed a two-factor check.
 * The server enforces the same rule on every admin API call; this gate just asks at the right moment.
 */
export function AdminMfaGate({ children }: { children: ReactNode }) {
  const q = useMfaStatus();
  const { reload } = q;
  // While setup is in progress the card stays up, even if a re-check already says "verified"
  // (the recovery codes must not disappear before they are saved).
  const [pinned, setPinned] = useState(false);
  // Re-check when the admin returns to the tab (the check expires after 12 hours).
  useEffect(() => {
    const onFocus = () => void reload();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [reload]);

  if (q.error && !q.data) return <Alert tone="error" title="Couldn't check your sign-in">{q.error}</Alert>;
  if (!q.data) return <div className="mx-auto max-w-md space-y-3 py-10"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-40" /></div>;
  if (!pinned && (!q.data.required || q.data.verified)) return <>{children}</>;
  return (
    <div className="mx-auto max-w-md py-8 animate-rise">
      {q.data.enabled && !pinned ? <VerifyCard onDone={reload} /> : <SetupCard onStart={() => setPinned(true)} onDone={async () => { setPinned(false); await reload(); }} />}
    </div>
  );
}

function GateHeader({ title, body }: { title: string; body: string }) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><ShieldCheck className="size-5" /></span>
      <div><h1 className="text-lg font-semibold tracking-tight">{title}</h1><p className="mt-0.5 text-sm text-ink-500">{body}</p></div>
    </div>
  );
}

function CodeInput({ value, onChange, autoFocus }: { value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  return (
    <Input
      inputMode="text"
      autoComplete="one-time-code"
      autoFocus={autoFocus}
      placeholder="123456"
      maxLength={11}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\s/g, ""))}
      className="font-mono text-lg tracking-[0.3em]"
      aria-label="Authentication code"
    />
  );
}

function VerifyCard({ onDone }: { onDone: () => Promise<void> }) {
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    setErr(undefined);
    try {
      await mfaActions.verify(code);
      await onDone();
    } catch (e) {
      setErr(message(e));
      setCode("");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="p-6">
      <GateHeader title="Confirm it's you" body="Enter the 6-digit code from your authenticator app to open the admin tools." />
      <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="space-y-4">
        <Field label="Authentication code" error={err} hint="Lost your phone? Use one of your recovery codes instead.">
          <CodeInput value={code} onChange={setCode} autoFocus />
        </Field>
        <Button type="submit" className="w-full" disabled={busy || code.length < 6}>{busy ? "Checking…" : "Continue"}</Button>
      </form>
    </Card>
  );
}

export function SetupCard({ onStart, onDone, bare }: { onStart: () => void; onDone: () => Promise<void>; bare?: boolean }) {
  const [step, setStep] = useState<"password" | "scan" | "codes">("password");
  const [password, setPassword] = useState("");
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);

  const start = async () => {
    setBusy(true);
    setErr(undefined);
    try {
      const r = await mfaActions.setup(password);
      setSetup({ secret: r.secret, qr: r.qr });
      onStart();
      setPassword("");
      setStep("scan");
    } catch (e) {
      setErr(message(e));
    } finally {
      setBusy(false);
    }
  };
  const confirm = async () => {
    setBusy(true);
    setErr(undefined);
    try {
      const r = await mfaActions.enable(code);
      setCodes(r.recoveryCodes);
      setStep("codes");
    } catch (e) {
      setErr(message(e));
      setCode("");
    } finally {
      setBusy(false);
    }
  };
  const text = `YSB recovery codes (each works once)\n\n${codes.join("\n")}\n`;
  const Wrap = bare ? "div" : Card;

  return (
    <Wrap className={bare ? "" : "p-6"}>
      {!bare && <GateHeader title="Set up two-factor authentication" body="Admin tools need a second step at sign-in. It takes about a minute with any authenticator app." />}
      <ol className="mb-5 flex gap-2 text-xs font-medium text-ink-500" aria-label="Setup progress">
        {(["password", "scan", "codes"] as const).map((s, i) => (
          <li key={s} className={`flex-1 rounded-full py-1 text-center transition-colors duration-200 ${step === s ? "bg-brand-600 text-white" : (["password", "scan", "codes"].indexOf(step) > i ? "bg-brand-50 text-brand-700" : "bg-ink-100")}`}>
            {i + 1}. {["Password", "Scan", "Save codes"][i]}
          </li>
        ))}
      </ol>

      {step === "password" && (
        <form onSubmit={(e) => { e.preventDefault(); void start(); }} className="space-y-4 animate-rise">
          <Field label="Your password" error={err} hint="We ask again so a stolen session can't add someone else's phone.">
            <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
          </Field>
          <Button type="submit" className="w-full" disabled={busy || !password}>{busy ? "Starting…" : "Continue"}</Button>
        </form>
      )}

      {step === "scan" && setup && (
        <form onSubmit={(e) => { e.preventDefault(); void confirm(); }} className="space-y-4 animate-rise">
          <div className="flex gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={setup.qr} alt="QR code for your authenticator app" width={132} height={132} className="size-[132px] shrink-0 rounded-lg border border-ink-200" />
            <div className="text-sm text-ink-700">
              <p className="flex items-center gap-1.5 font-medium"><Smartphone className="size-4 text-ink-400" /> Scan with your app</p>
              <p className="mt-1 text-ink-500">Google Authenticator, Microsoft Authenticator, 1Password or similar. Can&apos;t scan? Enter this key:</p>
              <code className="mt-2 block break-words rounded-md bg-ink-50 px-2 py-1.5 font-mono text-xs text-ink-900" data-testid="totp-secret">{setup.secret}</code>
            </div>
          </div>
          <Field label="6-digit code from the app" error={err}>
            <CodeInput value={code} onChange={setCode} autoFocus />
          </Field>
          <Button type="submit" className="w-full" disabled={busy || code.length !== 6}>{busy ? "Checking…" : "Turn on two-factor"}</Button>
        </form>
      )}

      {step === "codes" && (
        <div className="space-y-4 animate-rise">
          <div className="flex items-center gap-3"><SuccessCheck size={36} /><p className="text-sm font-medium">Two-factor authentication is on.</p></div>
          <Alert tone="warning" title="Save your recovery codes now">Each code works once if you lose your phone. They won&apos;t be shown again.</Alert>
          <ul className="grid grid-cols-2 gap-1.5 rounded-lg border border-ink-200 bg-ink-50 p-3 font-mono text-sm" data-testid="recovery-codes">
            {codes.map((c) => <li key={c}>{c}</li>)}
          </ul>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => void navigator.clipboard?.writeText(text).then(() => toast("Codes copied"))}><Copy className="size-4" /> Copy</Button>
            <Button variant="outline" size="sm" onClick={() => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" })); a.download = "ysb-recovery-codes.txt"; a.click(); }}><Download className="size-4" /> Download</Button>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-brand-600" checked={saved} onChange={(e) => setSaved(e.target.checked)} /> I&apos;ve saved my recovery codes</label>
          <Button className="w-full" disabled={!saved} onClick={() => void onDone()}><KeyRound className="size-4" /> {bare ? "Done" : "Open admin tools"}</Button>
        </div>
      )}
    </Wrap>
  );
}

/** Settings card: two-factor status, recovery codes, and setup for members who want it. */
export function SecurityCard() {
  const q = useMfaStatus();
  const [mode, setMode] = useState<null | "setup" | "regen">(null);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[]>([]);
  const [err, setErr] = useState<string>();
  const s = q.data;
  return (
    <Card>
      <div className="flex items-start justify-between gap-3 border-b border-ink-100 px-5 py-4">
        <div><h2 className="font-semibold">Two-factor authentication</h2><p className="mt-0.5 text-sm text-ink-500">A code from your phone at sign-in for admin tools.</p></div>
        {s && <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.enabled ? "bg-brand-50 text-brand-700" : "bg-ink-100 text-ink-500"}`}>{s.enabled ? "On" : "Off"}</span>}
      </div>
      <div className="space-y-3 p-5 text-sm text-ink-700">
        {!s ? <Skeleton className="h-10" /> : s.enabled ? (
          <>
            <p>{s.recoveryCodesLeft} of 10 recovery codes left.</p>
            {mode !== "regen" ? <Button variant="outline" size="sm" onClick={() => { setMode("regen"); setCodes([]); setErr(undefined); }}><KeyRound className="size-4" /> New recovery codes</Button> : codes.length ? (
              <ul className="grid grid-cols-2 gap-1.5 rounded-lg border border-ink-200 bg-ink-50 p-3 font-mono text-sm">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
            ) : (
              <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); try { setCodes((await mfaActions.regenerate(code)).recoveryCodes); setCode(""); void q.reload(); } catch (x) { setErr(message(x)); } }}>
                <Field label="Current 6-digit code" error={err}><CodeInput value={code} onChange={setCode} autoFocus /></Field>
                <Button type="submit" size="sm" disabled={code.length < 6}>Replace my codes</Button>
              </form>
            )}
          </>
        ) : mode === "setup" ? (
          <SetupCard bare onStart={() => undefined} onDone={async () => { setMode(null); await q.reload(); }} />
        ) : (
          <>
            <p>{s.required ? "Required for your admin role. You'll be asked to set it up when you open the admin tools." : "Optional for members. Recommended if you manage a club or business."}</p>
            <Button variant="outline" size="sm" onClick={() => setMode("setup")}><ShieldCheck className="size-4" /> Turn on</Button>
          </>
        )}
      </div>
    </Card>
  );
}
