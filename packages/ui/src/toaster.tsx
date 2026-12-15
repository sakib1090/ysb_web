"use client";
import { CheckCircle2, Info, XCircle } from "lucide-react";
import { useToasts } from "./toast";

export function Toaster() {
  const toasts = useToasts();
  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 left-4 z-[90] flex flex-col items-end gap-2 sm:left-auto">
      {toasts.map((t) => {
        const I = t.tone === "error" ? XCircle : t.tone === "info" ? Info : CheckCircle2;
        return (
          <div key={t.id} className="animate-toast pointer-events-auto flex w-full max-w-sm gap-3 rounded-xl border border-ink-200 bg-white p-3.5 pr-5 shadow-[var(--shadow-pop)]">
            <I className={t.tone === "error" ? "size-5 text-red-600" : t.tone === "info" ? "size-5 text-blue-600" : "size-5 text-brand-600"} />
            <div className="text-sm">
              <p className="font-medium text-ink-900">{t.title}</p>
              {t.body && <p className="mt-0.5 text-ink-500">{t.body}</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
