import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { viewerFromCookies } from "@ysb/core/auth/session";
import { isStaff } from "@ysb/core/auth/permissions";
import { SessionProvider } from "@/lib/session";
import { AdminShell } from "@/components/shell";
import { AdminMfaGate } from "@/components/mfa";

/** Everything in the panel needs an Admin Panel session from a staff account. APIs check again on every call. */
export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const viewer = await viewerFromCookies().catch(() => null);
  if (!viewer || !isStaff(viewer.roles)) {
    const path = (await headers()).get("x-pathname") ?? "";
    redirect(`/login/${path && path !== "/" ? `?next=${encodeURIComponent(path)}` : ""}`);
  }
  const session = { id: viewer.user._id.toHexString(), name: viewer.user.name, email: viewer.user.email, roles: viewer.roles, perms: [...viewer.perms] };
  return (
    <SessionProvider value={session}>
      <AdminShell>
        <AdminMfaGate>{children}</AdminMfaGate>
      </AdminShell>
    </SessionProvider>
  );
}
