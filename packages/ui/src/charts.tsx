"use client";
import { Area, AreaChart, Bar, BarChart as RBarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cn } from "./cn";

/** Charts: Recharts for axes-based charts; HTML rows for ranked bars and part-to-whole. One hue, muted gridlines. */

const tooltipStyle = { background: "#101828", border: "none", borderRadius: 8, color: "#fff", fontSize: 12, padding: "6px 10px" };
const axisTick = { fill: "#64748B", fontSize: 11 };

/** Vertical bars (Recharts). One hue; an optional highlighted bar draws the eye. */
export function BarChart({ data, height = 220, format = (n: number) => n.toLocaleString("en-IN"), highlight }: { data: { label: string; value: number }[]; height?: number; format?: (n: number) => string; highlight?: string }) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RBarChart data={data} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#F1F5F9" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} interval={0} />
          <YAxis tickLine={false} axisLine={false} tick={axisTick} tickFormatter={format} width={48} />
          <Tooltip cursor={{ fill: "#F0FDF4" }} contentStyle={tooltipStyle} itemStyle={{ color: "#fff" }} labelStyle={{ color: "#CBD5E1" }} formatter={(v) => [format(Number(v)), ""]} separator="" />
          <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={44}>
            {data.map((d) => (
              <Cell key={d.label} fill={!highlight || d.label === highlight ? "#15803D" : "#BBF7D0"} />
            ))}
          </Bar>
        </RBarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Trend line with soft area (Recharts). */
export function LineChart({ data, height = 220, format = (n: number) => n.toLocaleString("en-IN") }: { data: { label: string; value: number }[]; height?: number; format?: (n: number) => string }) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
          <defs>
            <linearGradient id="ysbArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#15803D" stopOpacity={0.16} />
              <stop offset="100%" stopColor="#15803D" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#F1F5F9" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} />
          <YAxis tickLine={false} axisLine={false} tick={axisTick} tickFormatter={format} width={52} />
          <Tooltip contentStyle={tooltipStyle} itemStyle={{ color: "#fff" }} labelStyle={{ color: "#CBD5E1" }} formatter={(v) => [format(Number(v)), ""]} separator="" cursor={{ stroke: "#CBD5E1" }} />
          <Area type="monotone" dataKey="value" stroke="#15803D" strokeWidth={2} fill="url(#ysbArea)" activeDot={{ r: 4, stroke: "#fff", strokeWidth: 2, fill: "#14532D" }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Horizontal bars with labels — best for ranked categories (divisions, categories). */
export function HBarList({ data, format = (n: number) => n.toLocaleString("en-IN") }: { data: { label: string; value: number; sub?: string }[]; format?: (n: number) => string }) {
  const max = Math.max(...data.map((d) => d.value)) || 1;
  return (
    <ul className="space-y-3">
      {data.map((d) => (
        <li key={d.label}>
          <div className="mb-1 flex items-baseline justify-between text-sm">
            <span className="text-ink-700">
              {d.label}
              {d.sub && <span className="ml-1.5 text-xs text-ink-400">{d.sub}</span>}
            </span>
            <span className="font-medium tabular-nums text-ink-900">{format(d.value)}</span>
          </div>
          <div className="h-2 rounded-full bg-ink-100">
            <div className="h-2 rounded-full bg-brand-600" style={{ width: `${(d.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Stacked proportion bar (part-to-whole) — preferred over pie charts. */
export function StackBar({ data }: { data: { label: string; value: number }[] }) {
  const total = data.reduce((a, d) => a + d.value, 0) || 1;
  const shades = ["bg-brand-800", "bg-brand-600", "bg-brand-300", "bg-ink-300", "bg-ink-200"];
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full">
        {data.map((d, i) => (
          <div key={d.label} className={cn(shades[i % shades.length], i > 0 && "border-l-2 border-white")} style={{ width: `${(d.value / total) * 100}%` }} title={`${d.label}: ${d.value}`} />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
        {data.map((d, i) => (
          <li key={d.label} className="flex items-center gap-1.5 text-xs text-ink-500">
            <span className={cn("size-2 rounded-sm", shades[i % shades.length])} />
            {d.label} <span className="font-medium tabular-nums text-ink-900">{Math.round((d.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
