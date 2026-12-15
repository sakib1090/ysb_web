import Link from "next/link";
import { Wordmark } from "@/components/site/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="delta-bg relative hidden flex-col justify-between bg-brand-800 p-12 text-white lg:flex">
        <Wordmark inverted />
        <div>
          <p className="max-w-md text-balance text-4xl font-semibold leading-tight tracking-[-0.03em]">Where Young Ideas Become Ventures.</p>
          <p className="mt-4 max-w-md text-white/70">One account for founders, students, mentors, investors, campus clubs and coordinators — with roles you can switch between.</p>
        </div>
        <p className="text-xs text-white/50">{process.env.NEXT_PUBLIC_YSB_OFFLINE === "true" ? "Prototype · authentication is simulated and nothing leaves this browser." : "Passwords are stored only as salted hashes. Your session is kept in a secure, http-only cookie."} <Link href="/policies/privacy" className="underline">Privacy</Link></p>
      </aside>
      <main id="main" className="flex flex-col bg-white">
        <div className="flex h-16 items-center justify-between px-6 lg:hidden"><Wordmark compact /></div>
        <div className="flex flex-1 items-center justify-center px-6 py-10">{children}</div>
      </main>
    </div>
  );
}
