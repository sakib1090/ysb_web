"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Megaphone, X, Wrench } from "lucide-react";
import { STAFF_ROLES } from "@ysb/shared";
import { useDemo } from "@/lib/store";
import { cn } from "@/lib/cn";
import { L, useChrome } from "./l";

/** The announcement bar above the header (Admin Panel → Website content → Announcements). */
export function AnnouncementBar() {
  const { announcement: a } = useChrome();
  const [closed, setClosed] = useState(false);
  if (!a || closed) return null;
  const tone = a.tone === "warning" ? "bg-amber-100 text-amber-900" : a.tone === "info" ? "bg-blue-50 text-blue-900" : "bg-brand-800 text-white";
  return (
    <div className={cn("animate-fade relative text-sm", tone)} role="region" aria-label="Announcement">
      <div className="container-page flex items-center justify-center gap-3 py-2 pr-10 text-center">
        <Megaphone className="hidden size-4 shrink-0 opacity-70 sm:block" />
        <p>
          <L en={a.text} bn={a.text_bn} />
          {a.href && (
            <Link href={a.href} className="ml-2 inline-flex items-center gap-1 font-medium underline underline-offset-2">
              {a.linkLabel || "Learn more"} <ArrowRight className="size-3.5" />
            </Link>
          )}
        </p>
        <button type="button" onClick={() => setClosed(true)} className="absolute right-3 rounded p-1 opacity-70 hover:opacity-100" aria-label="Dismiss announcement">
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}

/** Maintenance mode: visitors see a notice; signed-in staff still see the site (with a reminder). */
export function MaintenanceGate({ children }: { children: React.ReactNode }) {
  const { settings } = useChrome();
  const staff = useDemo((s) => !!s.me?.roles.some((r) => STAFF_ROLES.includes(r)));
  if (!settings.maintenance) return <>{children}</>;
  if (staff)
    return (
      <>
        <div className="bg-amber-100 text-center text-sm text-amber-900">
          <p className="container-page py-1.5">Maintenance mode is on — visitors see the maintenance notice. Turn it off in Admin Panel → Settings → Website.</p>
        </div>
        {children}
      </>
    );
  return (
    <main id="main" className="container-page flex min-h-[60vh] flex-col items-center justify-center py-24 text-center">
      <span className="flex size-12 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
        <Wrench className="size-6" />
      </span>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">{settings.siteName}</h1>
      <p className="mt-3 max-w-md text-ink-500">{settings.maintenanceMessage}</p>
    </main>
  );
}
