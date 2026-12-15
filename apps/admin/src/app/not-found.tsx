import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <p className="text-sm font-medium text-brand-700">404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">This page doesn&apos;t exist</h1>
      <Link href="/" className="mt-6 text-sm font-medium text-brand-700 hover:underline">Back to the Admin Panel</Link>
    </main>
  );
}
