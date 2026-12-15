"use client";
import { useEffect } from "react";
import Link from "next/link";
import { Mark } from "@/components/site/brand";

/** Shown when a page's server data could not be loaded (e.g. the database is unreachable). */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Report once per error; the server already logged server-side failures (matched by digest).
    void fetch("/api/v1/client-errors/", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-ysb-client": "web" },
      body: JSON.stringify({ message: String(error.message || "Render error").slice(0, 500), digest: error.digest, path: location.pathname.slice(0, 300), stack: error.stack?.slice(0, 4000) }),
    }).catch(() => {});
  }, [error]);
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <Mark size={48} />
      <p className="eyebrow mt-8">Temporarily unavailable</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">We couldn&apos;t load this page</h1>
      <p className="mt-2 text-ink-500">Our data service didn&apos;t respond. Please try again in a moment.</p>
      <div className="mt-6 flex gap-3">
        <button onClick={() => reset()} className="rounded-[10px] bg-brand-600 px-4 py-2.5 text-sm font-medium text-white">Try again</button>
        <Link href="/" className="rounded-[10px] border border-ink-200 bg-white px-4 py-2.5 text-sm font-medium">Go home</Link>
      </div>
    </main>
  );
}
