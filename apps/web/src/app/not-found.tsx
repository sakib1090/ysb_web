import Link from "next/link";
import { Mark } from "@/components/site/brand";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <Mark size={48} />
      <p className="eyebrow mt-8">404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">This page doesn&apos;t exist</h1>
      <p className="mt-2 text-ink-500">It may have moved, or the link may be wrong.</p>
      <div className="mt-6 flex gap-3">
        <Link href="/" className="rounded-[10px] bg-brand-600 px-4 py-2.5 text-sm font-medium text-white">Go home</Link>
        <Link href="/search" className="rounded-[10px] border border-ink-200 bg-white px-4 py-2.5 text-sm font-medium">Search</Link>
      </div>
    </main>
  );
}
