import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { viewerFromCookies } from "@ysb/core/auth/session";
import { isStaff } from "@ysb/core/auth/permissions";
import { LoginForm } from "./form";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const viewer = await viewerFromCookies().catch(() => null);
  const next = (await searchParams).next;
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  if (viewer && isStaff(viewer.roles)) redirect(safeNext);
  return <LoginForm next={safeNext} />;
}
