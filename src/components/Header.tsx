"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useStore } from "./store";
import { addDays, fmt } from "@/lib/dates";

export function DateNav() {
  const { date, setDate, today, start, maxDay } = useStore();
  return (
    <div className="flex items-center gap-1 rounded-full bg-ink p-1 text-white">
      <button aria-label="Previous day" disabled={date <= start} onClick={() => setDate(addDays(date, -1))} className="grid size-9 place-items-center rounded-full hover:bg-white/10 disabled:opacity-30 cursor-pointer"><ChevronLeft size={18} /></button>
      <label className="relative px-2 text-sm font-semibold cursor-pointer min-w-[118px] text-center">
        {date === today ? "Today" : fmt(date, { weekday: "short", day: "numeric", month: "short" })}
        <input type="date" value={date} min={start} max={maxDay} onChange={(e) => e.target.value && setDate(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" aria-label="Pick date" />
      </label>
      <button aria-label="Next day" disabled={date >= maxDay} onClick={() => setDate(addDays(date, 1))} className="grid size-9 place-items-center rounded-full hover:bg-white/10 disabled:opacity-30 cursor-pointer"><ChevronRight size={18} /></button>
    </div>
  );
}

export function PageHeader({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  return (
    <div className="card card-pad mb-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold tracking-tight">{title}</h1>
        {sub && <p className="text-sm text-muted">{sub}</p>}
      </div>
      {right}
    </div>
  );
}
