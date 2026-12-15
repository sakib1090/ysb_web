import Link from "next/link";
import { cn } from "@/lib/cn";

/** Official YSB mark: a sprout rising under the red sun of the flag.
 *  On dark backgrounds (inverted) it sits in its white tile; on light backgrounds the symbol stands alone. */
const LEFT = "M256 302 C212 300 166 278 140 234 L122 196 C119 189 124 183 131 185 C186 199 230 230 256 270 Z";
const RIGHT = "M256 302 C300 300 346 278 372 234 L390 196 C393 189 388 183 381 185 C326 199 282 230 256 270 Z";
export function Mark({ size = 32, className, inverted }: { size?: number; className?: string; inverted?: boolean }) {
  const sprout = (
    <>
      <circle cx="256" cy="152" r="60" fill="#E4313F" />
      <path d={LEFT} fill="#006A4E" />
      <path d={RIGHT} fill="#006A4E" />
      <rect x="239" y="272" width="34" height="176" rx="17" fill="#006A4E" />
      <rect x="239" y="272" width="34" height="34" fill="#006A4E" />
    </>
  );
  return inverted ? (
    <svg width={size} height={size} viewBox="0 0 512 512" className={className} aria-hidden>
      <rect width="512" height="512" rx="116" fill="#FFFFFF" />
      {sprout}
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="77 90 358 358" className={className} aria-hidden>
      {sprout}
    </svg>
  );
}

export function Wordmark({ className, inverted, compact }: { className?: string; inverted?: boolean; compact?: boolean }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2.5", className)} aria-label="Youth Startup Bangladesh — home">
      <Mark inverted={inverted} />
      <span className={cn("leading-none", inverted ? "text-white" : "text-ink-900")}>
        <span className="block text-[15px] font-semibold tracking-tight">Youth Startup Bangladesh</span>
        {!compact && <span className={cn("mt-0.5 block text-[11px] tracking-wide", inverted ? "text-white/60" : "text-ink-500")}>Where Young Ideas Become Ventures</span>}
      </span>
    </Link>
  );
}
