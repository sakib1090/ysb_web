"use client";
import Link from "next/link";
import { cloneElement, forwardRef, isValidElement, useEffect, useId, useRef, useState, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Info, AlertTriangle, CheckCircle2, XCircle, X } from "lucide-react";
import { cn } from "./cn";
import { initials } from "@ysb/shared";

// ───────── Button
type BtnVariant = "primary" | "secondary" | "outline" | "ghost" | "dark" | "danger" | "link";
type BtnSize = "sm" | "md" | "lg" | "icon";
const btnBase =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium transition-[background,color,border,box-shadow,transform] duration-150 disabled:pointer-events-none disabled:opacity-50 active:translate-y-px select-none";
const btnVariants: Record<BtnVariant, string> = {
  primary: "bg-brand-600 text-white hover:bg-brand-700 shadow-[inset_0_1px_0_rgba(255,255,255,.12),0_1px_2px_rgba(16,24,40,.12)]",
  secondary: "bg-brand-50 text-brand-800 hover:bg-brand-100",
  outline: "border border-ink-200 bg-white text-ink-900 hover:border-ink-300 hover:bg-ink-50 shadow-[0_1px_2px_rgba(16,24,40,.04)]",
  ghost: "text-ink-700 hover:bg-ink-100 hover:text-ink-900",
  dark: "bg-navy text-white hover:bg-ink-700",
  danger: "bg-red-600 text-white hover:bg-red-700",
  link: "text-brand-700 hover:text-brand-800 underline-offset-4 hover:underline px-0",
};
const btnSizes: Record<BtnSize, string> = {
  sm: "h-8 px-3 text-[13px] rounded-lg",
  md: "h-10 px-4 text-sm rounded-[10px]",
  lg: "h-12 px-5 text-[15px] rounded-xl",
  icon: "h-9 w-9 rounded-lg",
};
export type ButtonProps = ComponentProps<"button"> & { variant?: BtnVariant; size?: BtnSize; href?: string; external?: boolean };
export function Button({ variant = "primary", size = "md", className, href, external, children, ...rest }: ButtonProps) {
  const cls = cn(btnBase, btnVariants[variant], btnSizes[size], variant === "link" && "h-auto", className);
  if (href)
    return external ? (
      <a href={href} target="_blank" rel="noreferrer" className={cls}>
        {children}
      </a>
    ) : (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  return (
    <button type="button" className={cls} {...rest}>
      {children}
    </button>
  );
}

// ───────── Badge
type Tone = "neutral" | "green" | "amber" | "red" | "blue" | "navy" | "outline";
const tones: Record<Tone, string> = {
  neutral: "bg-ink-100 text-ink-700",
  green: "bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-200/70",
  amber: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200/70",
  red: "bg-red-50 text-red-700 ring-1 ring-inset ring-red-200/70",
  blue: "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200/70",
  navy: "bg-navy text-white",
  outline: "bg-white text-ink-700 ring-1 ring-inset ring-ink-200",
};
export function Badge({ tone = "neutral", className, children, ...rest }: ComponentProps<"span"> & { tone?: Tone }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap", tones[tone], className)} {...rest}>
      {children}
    </span>
  );
}

// ───────── Card
export function Card({ className, interactive, ...rest }: ComponentProps<"div"> & { interactive?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-card)] border border-ink-200 bg-white shadow-[var(--shadow-card)]",
        interactive && "transition duration-200 hover:-translate-y-0.5 hover:border-ink-300 hover:shadow-[var(--shadow-lift)]",
        className,
      )}
      {...rest}
    />
  );
}
export const CardHeader = ({ title, description, action, className }: { title: ReactNode; description?: ReactNode; action?: ReactNode; className?: string }) => (
  <div className={cn("flex items-start justify-between gap-4 border-b border-ink-100 px-5 py-4", className)}>
    <div className="min-w-0">
      <h3 className="text-[15px] font-semibold tracking-tight text-ink-900">{title}</h3>
      {description && <p className="mt-0.5 text-sm text-ink-500">{description}</p>}
    </div>
    {action}
  </div>
);

// ───────── Form controls
const fieldCls =
  "w-full rounded-[10px] border border-ink-200 bg-white px-3 text-sm text-ink-900 placeholder:text-ink-400 shadow-[0_1px_2px_rgba(16,24,40,.03)] transition focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-600/10 disabled:bg-ink-50 aria-[invalid=true]:border-red-500 aria-[invalid=true]:focus:ring-red-500/10";
export const Input = forwardRef<HTMLInputElement, ComponentProps<"input">>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cn(fieldCls, "h-10", className)} {...rest} />;
});
export const Textarea = forwardRef<HTMLTextAreaElement, ComponentProps<"textarea">>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cn(fieldCls, "min-h-24 py-2.5 leading-relaxed", className)} {...rest} />;
});
export function Select({ className, children, ...rest }: ComponentProps<"select">) {
  return (
    <div className="relative">
      <select className={cn(fieldCls, "h-10 appearance-none pr-9", className)} {...rest}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
    </div>
  );
}
/**
 * Label + control + message. When the control is a single element without an id, Field gives it one and
 * links the label (`for`), the error/hint (`aria-describedby`) and the invalid state (`aria-invalid`), so
 * every form is announced correctly by screen readers without each caller wiring ids by hand.
 */
export function Field({ label, hint, error, children, required, htmlFor }: { label: string; hint?: string; error?: string; children: ReactNode; required?: boolean; htmlFor?: string }) {
  const autoId = useId();
  const single = isValidElement<{ id?: string; "aria-describedby"?: string }>(children) && typeof children.type !== "symbol" ? children : null;
  const id = htmlFor ?? single?.props.id ?? (single ? autoId : undefined);
  const msgId = error || hint ? `${id ?? autoId}-msg` : undefined;
  const control =
    single && !htmlFor
      ? cloneElement(single as ReactElement<Record<string, unknown>>, {
          id,
          "aria-invalid": error ? true : undefined,
          "aria-describedby": [single.props["aria-describedby"], msgId].filter(Boolean).join(" ") || undefined,
        })
      : children;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-ink-700">
        {label}
        {required && <span className="ml-0.5 text-red-600">*</span>}
      </label>
      {control}
      {error ? (
        <p id={msgId} role="alert" className="flex animate-fade items-center gap-1 text-xs text-red-600">
          <XCircle className="size-3.5" />
          {error}
        </p>
      ) : hint ? (
        <p id={msgId} className="text-xs text-ink-500">{hint}</p>
      ) : null}
    </div>
  );
}
export function Switch({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-6 py-3">
      <div>
        <label htmlFor={id} className="text-sm font-medium text-ink-900">
          {label}
        </label>
        {description && <p className="text-sm text-ink-500">{description}</p>}
      </div>
      <button
        id={id}
        role="switch"
        type="button"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn("relative mt-0.5 inline-flex h-6 w-11 shrink-0 rounded-full transition", checked ? "bg-brand-600" : "bg-ink-300")}
      >
        <span className={cn("absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition", checked && "translate-x-5")} />
      </button>
    </div>
  );
}
export function Checkbox({ label, checked, onChange }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-sm text-ink-700">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-4 rounded border-ink-300 accent-brand-600" />
      <span>{label}</span>
    </label>
  );
}

// ───────── Avatar
const avatarPalette = ["bg-brand-100 text-brand-800", "bg-[#E7EEF7] text-[#1E3A5F]", "bg-[#F3EEE4] text-[#6B4E16]", "bg-[#EAF0EC] text-[#24513A]", "bg-[#EFEAF5] text-[#4B3670]", "bg-[#F6E9E7] text-[#7A2E25]"];
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
export function Avatar({ name, size = 40, className, ring }: { name: string; size?: number; className?: string; ring?: boolean }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: Math.max(11, size * 0.36) }}
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-semibold tracking-tight", avatarPalette[hash(name) % avatarPalette.length], ring && "ring-4 ring-white", className)}
    >
      {initials(name)}
    </span>
  );
}
export function Logo({ name, size = 44, className }: { name: string; size?: number; className?: string }) {
  const tone = ["bg-brand-700", "bg-navy", "bg-[#1E3A5F]", "bg-[#6B4E16]", "bg-[#24513A]", "bg-[#7A2E25]"][hash(name) % 6];
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      className={cn("inline-flex shrink-0 items-center justify-center rounded-xl font-semibold text-white", tone, className)}
    >
      {name[0]}
    </span>
  );
}

// ───────── Feedback
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("relative overflow-hidden rounded-md bg-ink-100 after:absolute after:inset-0 after:-translate-x-full after:animate-[shimmer_1.4s_infinite] after:bg-gradient-to-r after:from-transparent after:via-white/60 after:to-transparent", className)} />;
}
const alertTones = {
  info: { c: "border-blue-200 bg-blue-50 text-blue-900", I: Info },
  success: { c: "border-brand-200 bg-brand-50 text-brand-900", I: CheckCircle2 },
  warning: { c: "border-amber-200 bg-amber-50 text-amber-900", I: AlertTriangle },
  error: { c: "border-red-200 bg-red-50 text-red-900", I: XCircle },
};
export function Alert({ tone = "info", title, children, className }: { tone?: keyof typeof alertTones; title?: ReactNode; children?: ReactNode; className?: string }) {
  const { c, I } = alertTones[tone];
  return (
    <div role="status" className={cn("flex gap-3 rounded-xl border px-4 py-3 text-sm", c, className)}>
      <I className="mt-0.5 size-4 shrink-0" />
      <div>
        {title && <p className="font-medium">{title}</p>}
        {children && <div className={cn(title && "mt-0.5", "opacity-90")}>{children}</div>}
      </div>
    </div>
  );
}
export function EmptyState({ icon: Icon, title, body, action }: { icon: React.ElementType; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-dashed border-ink-300 bg-white px-6 py-14 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-xl border border-ink-200 bg-ink-50">
        <Icon className="size-5 text-ink-500" />
      </div>
      <h3 className="font-semibold text-ink-900">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-ink-500">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

// ───────── Tabs
export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: { value: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div role="tablist" className={cn("flex gap-1 overflow-x-auto border-b border-ink-200", className)}>
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          type="button"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cn(
            "relative -mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition",
            value === t.value ? "border-brand-600 text-ink-900" : "border-transparent text-ink-500 hover:text-ink-900",
          )}
        >
          {t.label}
          {t.count !== undefined && <span className={cn("rounded-full px-1.5 text-xs", value === t.value ? "bg-brand-50 text-brand-700" : "bg-ink-100 text-ink-500")}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex rounded-[10px] border border-ink-200 bg-ink-100/60 p-0.5">
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)} className={cn("rounded-lg px-3 py-1.5 text-[13px] font-medium transition", value === o.value ? "bg-white text-ink-900 shadow-sm" : "text-ink-500 hover:text-ink-900")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ───────── Modal
export function Modal({ open, onClose, title, description, children, footer, size = "md" }: { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; footer?: ReactNode; size?: "sm" | "md" | "lg" }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    ref.current?.querySelector<HTMLElement>("input,textarea,select,button")?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4">
      <div className="animate-fade absolute inset-0 bg-navy/40 backdrop-blur-[2px]" onClick={onClose} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn("animate-pop relative flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-[var(--shadow-pop)] sm:rounded-2xl", { sm: "sm:max-w-md", md: "sm:max-w-lg", lg: "sm:max-w-2xl" }[size])}
      >
        <div className="flex items-start justify-between gap-4 border-b border-ink-100 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold tracking-tight">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-ink-500">{description}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 rounded-lg p-1.5 text-ink-500 hover:bg-ink-100">
            <X className="size-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-ink-100 bg-ink-50/60 px-6 py-3">{footer}</div>}
      </div>
    </div>
  );
}
export function ConfirmDialog({ open, onClose, onConfirm, title, body, confirmLabel = "Confirm", danger }: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; body: string; confirmLabel?: string; danger?: boolean }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm text-ink-700">{body}</p>
    </Modal>
  );
}

// ───────── Dropdown
export function Dropdown({ trigger, children, align = "right", className }: { trigger: ReactNode; children: (close: () => void) => ReactNode; align?: "left" | "right"; className?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", h);
    document.addEventListener("keydown", k);
    return () => {
      document.removeEventListener("mousedown", h);
      document.removeEventListener("keydown", k);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <div onClick={() => setOpen((o) => !o)}>{trigger}</div>
      {open && (
        <div className={cn("animate-pop absolute z-[70] mt-2 min-w-56 rounded-xl border border-ink-200 bg-white p-1 shadow-[var(--shadow-pop)]", align === "right" ? "right-0" : "left-0", className)}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}
export function MenuItem({ children, onClick, href, icon: Icon, danger, active }: { children: ReactNode; onClick?: () => void; href?: string; icon?: React.ElementType; danger?: boolean; active?: boolean }) {
  const cls = cn("flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition", danger ? "text-red-600 hover:bg-red-50" : "text-ink-700 hover:bg-ink-100 hover:text-ink-900", active && "bg-brand-50 text-brand-800");
  const inner = (
    <>
      {Icon && <Icon className="size-4 opacity-70" />}
      {children}
    </>
  );
  return href ? (
    <Link href={href} className={cls} onClick={onClick}>
      {inner}
    </Link>
  ) : (
    <button type="button" className={cls} onClick={onClick}>
      {inner}
    </button>
  );
}

// ───────── Pagination
export function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-4 pt-6">
      <p className="text-sm text-ink-500">
        Page {page} of {pages}
      </p>
      <div className="flex gap-1">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          <ChevronLeft className="size-4" /> Prev
        </Button>
        {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
          <Button key={p} variant={p === page ? "dark" : "ghost"} size="sm" className="w-8 px-0" onClick={() => onChange(p)} aria-current={p === page ? "page" : undefined}>
            {p}
          </Button>
        ))}
        <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
          Next <ChevronRight className="size-4" />
        </Button>
      </div>
    </nav>
  );
}

// ───────── Stat
export function Stat({ label, value, delta, icon: Icon, hint }: { label: string; value: ReactNode; delta?: string; icon?: React.ElementType; hint?: string }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-ink-500">{label}</p>
        {Icon && <Icon className="size-4 text-ink-400" />}
      </div>
      <p className="mt-2 text-[28px] font-semibold leading-none tracking-tight tabular-nums">{value}</p>
      {(delta || hint) && (
        <p className="mt-2 text-xs text-ink-500">
          {delta && <span className="mr-1 font-medium text-brand-700">{delta}</span>}
          {hint}
        </p>
      )}
    </Card>
  );
}

// ───────── Table
export function Table({ head, children, className }: { head: ReactNode[]; children: ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-ink-200 bg-ink-50/70 text-xs font-medium uppercase tracking-wide text-ink-500">
            {head.map((h, i) => (
              <th key={i} className="px-4 py-2.5 font-medium first:pl-5 last:pr-5">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-100">{children}</tbody>
      </table>
    </div>
  );
}
export const Td = ({ children, className }: { children?: ReactNode; className?: string }) => <td className={cn("px-4 py-3 align-middle first:pl-5 last:pr-5", className)}>{children}</td>;

export function Progress({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-ink-100", className)} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${value}%` }} />
    </div>
  );
}
