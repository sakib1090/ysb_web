"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Rises into place the first time it scrolls into view. Content is visible on the server render and stays
 * visible without JavaScript; only elements that are below the fold when the page hydrates are hidden first.
 */
export function Reveal({ children, index = 0, className, as: Tag = "div" }: { children: ReactNode; index?: number; className?: string; as?: "div" | "section" | "li" }) {
  const ref = useRef<HTMLElement>(null);
  const [state, setState] = useState<"idle" | "pending" | "in">("idle");
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced() || !("IntersectionObserver" in window)) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return; // already on screen: leave it alone
    setState("pending");
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setState("in");
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const cls = [className, state === "pending" ? "reveal-pending" : state === "in" ? "reveal-in" : ""].filter(Boolean).join(" ");
  return (
    <Tag ref={ref as never} className={cls || undefined} style={index ? ({ "--reveal-i": index } as React.CSSProperties) : undefined}>
      {children}
    </Tag>
  );
}

/**
 * A number that counts up once when it first enters view (e.g. "1,240" or "64+"). Non-numeric values render
 * as they are. The final text is in the server HTML, so crawlers and screen readers always get the real value.
 */
export function CountUp({ value, duration = 900 }: { value: string | number; duration?: number }) {
  const text = String(value);
  const m = text.match(/^([^\d]*)([\d,]+)(.*)$/);
  const target = m ? Number(m[2].replace(/,/g, "")) : NaN;
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState<string | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !m || !Number.isFinite(target) || target < 10 || reduced() || !("IntersectionObserver" in window)) return;
    const fmt = (n: number) => `${m[1]}${m[2].includes(",") ? Math.round(n).toLocaleString("en-IN") : Math.round(n)}${m[3]}`;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (t: number) => {
        const p = Math.min(1, (t - t0) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        setShown(fmt(target * eased));
        if (p < 1) raf = requestAnimationFrame(tick);
        else setShown(null);
      };
      setShown(fmt(0));
      raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  return (
    <span ref={ref} aria-label={text}>
      <span aria-hidden="true">{shown ?? text}</span>
    </span>
  );
}

/** A tick that draws itself once — used after a registration, nomination or other submission succeeds. */
export function SuccessCheck({ size = 40 }: { size?: number }) {
  return (
    <span className="inline-flex animate-pop items-center justify-center rounded-full bg-brand-50 text-brand-700" style={{ width: size, height: size }}>
      <svg viewBox="0 0 24 24" width={size * 0.55} height={size * 0.55} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="check-draw" aria-hidden="true">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </span>
  );
}
