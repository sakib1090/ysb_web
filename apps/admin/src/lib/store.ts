"use client";
/**
 * Small client stores for the Admin Panel: the signed-in staff member and the public catalog (clubs, events,
 * award categories) some screens need for names and pickers. Server data only — nothing here is a source of truth.
 */
import { useSyncExternalStore } from "react";
import { emptyCatalog, type Catalog } from "@ysb/shared";
import { api } from "./api";

export { toast, useToasts, type Toast } from "@ysb/ui/toast";
export const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

function store<T>(initial: T) {
  let value = initial;
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set: (v: T) => {
      value = v;
      subs.forEach((f) => f());
    },
    subscribe: (f: () => void) => (subs.add(f), () => void subs.delete(f)),
  };
}

const catalogStore = store<{ data: Catalog; loaded: boolean }>({ data: emptyCatalog(), loaded: false });
let loading: Promise<void> | null = null;

export function refreshCatalog() {
  loading = api<Catalog>("GET", "/catalog")
    .then((data) => catalogStore.set({ data, loaded: true }))
    .catch(() => catalogStore.set({ ...catalogStore.get(), loaded: true }))
    .finally(() => (loading = null));
  return loading;
}

/** The catalog, loaded on first use. */
export function useCatalog(): Catalog {
  const s = useSyncExternalStore(catalogStore.subscribe, catalogStore.get, catalogStore.get);
  if (!s.loaded && !loading && typeof window !== "undefined") void refreshCatalog();
  return s.data;
}
