"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, MailWarning } from "lucide-react";
import { actions, useDemo } from "@/lib/store";
import { Button, Skeleton } from "@/components/ui/primitives";

function Inner() {
  const token = useSearchParams().get("token") ?? "";
  const loggedIn = useDemo((s) => !!s.me);
  const [state, setState] = useState<"working" | "ok" | "error">("working");
  const [msg, setMsg] = useState("");
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    if (!token) return void (setState("error"), setMsg("This link is incomplete."));
    void actions.verifyEmail(token).then((r) => (r.ok ? setState("ok") : (setState("error"), setMsg(r.error))));
  }, [token]);
  if (state === "working") return <Skeleton className="h-32" />;
  return state === "ok" ? (
    <div>
      <CheckCircle2 className="size-10 text-brand-600" />
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">Email confirmed</h1>
      <p className="mt-2 text-ink-500">Thanks — your address is verified.</p>
      <Button href={loggedIn ? "/dashboard" : "/login"} className="mt-6">{loggedIn ? "Go to my dashboard" : "Log in"}</Button>
    </div>
  ) : (
    <div>
      <MailWarning className="size-10 text-amber-600" />
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">We couldn&apos;t confirm your email</h1>
      <p className="mt-2 text-ink-500">{msg}</p>
      {loggedIn && <Button variant="outline" className="mt-6" onClick={() => actions.resendVerification()}>Send a new link</Button>}
    </div>
  );
}

export default function VerifyEmail() {
  return (
    <div className="w-full max-w-md">
      <Suspense>
        <Inner />
      </Suspense>
    </div>
  );
}
