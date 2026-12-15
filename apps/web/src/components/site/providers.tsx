"use client";
import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { useDemo } from "@/lib/store";
import { translate, translateText, type DictKey } from "@/lib/i18n";

/** Keeps <html lang> in sync with the demo language so Bangla typography applies. */
export function LangSync() {
  const lang = useDemo((s) => s.lang);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return null;
}

export function useT() {
  const lang = useDemo((s) => s.lang);
  return (key: DictKey, vars?: Record<string, string | number>) => translate(lang, key, vars);
}

/** Translate an interface label by its English text (falls back to the English). */
export function useTx() {
  const lang = useDemo((s) => s.lang);
  return (english: string, vars?: Record<string, string | number>) => translateText(lang, english, vars);
}

export function T({ k }: { k: DictKey }) {
  const t = useT();
  return <>{t(k)}</>;
}

/** Visible notice when server data could not be loaded. The app never substitutes demo data. */
export function DataStatus() {
  const error = useDemo((s) => s.catalogError ?? s.stateError);
  if (!error) return null;
  return (
    <div role="alert" className="sticky top-0 z-[70] flex items-center justify-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
      <AlertTriangle className="size-4 shrink-0" /> {error}
    </div>
  );
}
