import type { Metadata } from "next";
import { DashShell } from "@/components/dash/shell";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false, follow: false } };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <DashShell>{children}</DashShell>;
}
