import { useSyncExternalStore } from "react";

/** Toasts shared by every YSB app: `toast("Saved", "Optional detail", "success" | "info" | "error")`. */
export type Toast = { id: string; title: string; body?: string; tone?: "success" | "info" | "error" };
const EMPTY_TOASTS: Toast[] = [];
let toasts: Toast[] = EMPTY_TOASTS;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function toast(title: string, body?: string, tone: Toast["tone"] = "success") {
  const t: Toast = { id: Math.random().toString(36).slice(2), title, body, tone };
  toasts = [...toasts, t];
  emit();
  setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== t.id);
    emit();
  }, tone === "error" ? 6000 : 3800);
}

const subscribeToasts = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const getToastsSnapshot = () => toasts;
const getServerToastsSnapshot = () => EMPTY_TOASTS;

export function useToasts() {
  return useSyncExternalStore(subscribeToasts, getToastsSnapshot, getServerToastsSnapshot);
}
