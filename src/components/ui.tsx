"use client";
import type { ReactNode } from "react";

export function Ring({ value, max, size = 64, stroke = 7, color = "var(--lime)", track = "rgba(255,255,255,0.12)", children }:
  { value: number; max: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(value / max, 1) : 0;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)} style={{ transition: "stroke-dashoffset .4s" }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-xs font-semibold">{children}</div>
    </div>
  );
}

export function Bar({ value, max, color = "var(--lime)" }: { value: number; max: number; color?: string }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <div className="h-2 w-full rounded-full bg-line overflow-hidden">
      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

export function Num({ value, onChange, placeholder, step = 1, className = "field-sm", min = 0, ariaLabel }:
  { value: number | undefined; onChange: (v: number | undefined) => void; placeholder?: string; step?: number; className?: string; min?: number; ariaLabel?: string }) {
  return (
    <input
      type="number" inputMode="decimal" step={step} min={min} aria-label={ariaLabel}
      className={className} placeholder={placeholder}
      value={value === undefined || value === 0 ? "" : value}
      onChange={(e) => {
        const v = e.target.value === "" ? undefined : Number(e.target.value);
        onChange(v === undefined || Number.isNaN(v) ? undefined : v);
      }}
    />
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-4 gap-2">
      <h2 className="h2">{children}</h2>
      {right}
    </div>
  );
}

export const toneClass: Record<string, string> = {
  lime: "bg-lime text-ink",
  green: "bg-green text-white",
  amber: "bg-orange text-ink",
  red: "bg-red text-white",
  blue: "bg-blue text-white",
  gray: "bg-white/15 text-white",
};
