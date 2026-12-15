import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

export function PageHero({ eyebrow, title, body, crumbs, children, dark, className }: { eyebrow?: React.ReactNode; title: React.ReactNode; body?: React.ReactNode; crumbs?: { label: React.ReactNode; href?: string }[]; children?: React.ReactNode; dark?: boolean; className?: string }) {
  return (
    <section className={cn("border-b", dark ? "delta-bg border-brand-900 bg-brand-800 text-white" : "border-ink-200 bg-white", className)}>
      <div className="container-page py-12 lg:py-16">
        {crumbs && (
          <nav aria-label="Breadcrumb" className={cn("mb-6 flex flex-wrap items-center gap-1 text-sm", dark ? "text-white/60" : "text-ink-500")}>
            <Link href="/" className="hover:underline">
              Home
            </Link>
            {crumbs.map((c, i) => (
              <span key={i} className="flex items-center gap-1">
                <ChevronRight className="size-3.5" />
                {c.href ? (
                  <Link href={c.href} className="hover:underline">
                    {c.label}
                  </Link>
                ) : (
                  <span className={dark ? "text-white" : "text-ink-900"}>{c.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        {eyebrow && <p className={cn("eyebrow", dark && "!text-brand-300")}>{eyebrow}</p>}
        <h1 className="mt-3 max-w-3xl text-balance text-4xl font-semibold tracking-[-0.03em] md:text-5xl">{title}</h1>
        {body && <p className={cn("mt-4 max-w-2xl text-lg leading-relaxed", dark ? "text-white/70" : "text-ink-500")}>{body}</p>}
        {children && <div className="mt-8">{children}</div>}
      </div>
    </section>
  );
}
