"use client";
import { createContext, useContext, type ReactNode } from "react";
import type { Role } from "@ysb/shared";

/** The signed-in staff member, resolved on the server for each page load. Used only to tailor the UI. */
export type StaffSession = { id: string; name: string; email: string; roles: Role[]; perms: string[] };
const Ctx = createContext<StaffSession | null>(null);

export function SessionProvider({ value, children }: { value: StaffSession; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useSession() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useSession outside the Admin Panel shell");
  return s;
}
/** Convenience check for showing or hiding controls. The server checks every request again. */
export function useCan() {
  const s = useContext(Ctx);
  return (p: string) => !!s?.perms.includes(p);
}
