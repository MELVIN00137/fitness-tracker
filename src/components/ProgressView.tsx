"use client";
import { useMemo, useState } from "react";
import { Bar as RBar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { useStore } from "./store";
import { PageHeader } from "./Header";
import { SectionTitle } from "./ui";
import { allExercises, classify, dayTotals, dayVolume, exerciseHistory, weightSeries } from "@/lib/nutrition";
import { addDays, fmt, lastNDays, weekStart } from "@/lib/dates";

const RANGES = [{ k: 14, l: "2W" }, { k: 30, l: "1M" }, { k: 90, l: "3M" }, { k: 365, l: "1Y" }];
const tip = { contentStyle: { borderRadius: 14, border: "none", boxShadow: "0 6px 24px rgba(0,0,0,.1)", fontSize: 12 } };
const axis = { tickLine: false, axisLine: false, fontSize: 11, stroke: "#8a8f88" } as const;

export default function ProgressView() {
  const { db, start, maxDay, targetsFor } = useStore();
  const [range, setRange] = useState(30);
  const [exId, setExId] = useState("incline_smith");
  const t = targetsFor(maxDay);
  const days = useMemo(() => lastNDays(maxDay, range).filter((k) => k >= start), [maxDay, range, start]);
  const from = days[0];
  const label = (k: string) => fmt(k, { day: "numeric", month: "short" });

  const daily = useMemo(() => days.map((k) => {
    const d = db.days[k];
    const tot = dayTotals(d);
    return { date: label(k), kcal: tot.kcal || null, protein: tot.protein || null, water: d?.waterMl ? +(d.waterMl / 1000).toFixed(2) : null, sleep: d?.sleepH ?? null, steps: d?.steps ?? null };
  }), [db, days]);

  const weights = useMemo(() => {
    const s = weightSeries(db).filter((p) => p.date >= from);
    return s.map((p, i) => {
      const win = s.slice(Math.max(0, i - 6), i + 1).filter((x) => x.date >= addDays(p.date, -6));
      return { date: label(p.date), weight: p.weight, avg: +(win.reduce((a, b) => a + b.weight, 0) / win.length).toFixed(1) };
    });
  }, [db, from]);

  const ex = useMemo(() => exerciseHistory(db, exId).filter((h) => h.date >= from).map((h) => ({ ...h, date: label(h.date) })), [db, exId, from]);

  const weekly = useMemo(() => {
    const m = new Map<string, { week: string; volume: number; kcal: number[]; }>();
    for (const k of days) {
      const w = weekStart(k);
      const e = m.get(w) ?? { week: label(w), volume: 0, kcal: [] };
      const d = db.days[k];
      e.volume += dayVolume(d);
      const kc = dayTotals(d).kcal; if (kc) e.kcal.push(kc);
      m.set(w, e);
    }
    return [...m.values()].map((w) => {
      const avg = w.kcal.length ? Math.round(w.kcal.reduce((a, b) => a + b, 0) / w.kcal.length) : 0;
      return { week: w.week, volume: w.volume, avgKcal: avg || null, deficit: avg ? t.tdee - avg : null, status: avg ? classify(avg, t.tdee).label : "" };
    });
  }, [db, days, t.tdee]);

  const meas = db.checkins.filter((c) => c.date >= from && (c.waist || c.chest || c.arms)).map((c) => ({ date: label(c.date), waist: c.waist, chest: c.chest, arms: c.arms }));

  return (
    <div>
      <PageHeader title="Progress" sub="Your trends over time" right={
        <div className="flex gap-1 rounded-full bg-panel p-1">
          {RANGES.map((r) => <button key={r.k} onClick={() => setRange(r.k)} className={`rounded-full px-3.5 py-1.5 text-sm font-semibold cursor-pointer ${range === r.k ? "bg-ink text-white" : ""}`}>{r.l}</button>)}
        </div>} />

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Body weight" note={`Goal ${db.profile.targetWeight} kg · line = 7-day average`}>
          {weights.length ? (
            <LineChart data={weights}>
              <CartesianGrid vertical={false} stroke="#eef0ea" />
              <XAxis dataKey="date" {...axis} /><YAxis {...axis} width={40} domain={[(m: number) => Math.floor(Math.min(m, db.profile.targetWeight) - 1), (m: number) => Math.ceil(m + 1)]} allowDecimals={false} />
              <Tooltip {...tip} />
              <ReferenceLine y={db.profile.targetWeight} stroke="#9bc41a" strokeDasharray="5 5" />
              <Line dataKey="weight" name="Weigh-in" stroke="#c6d0c0" strokeWidth={0} dot={{ r: 3.5, fill: "#9aa394" }} />
              <Line dataKey="avg" name="7-day avg" stroke="#121412" strokeWidth={2.5} dot={false} />
            </LineChart>
          ) : <Empty />}
        </ChartCard>

        <ChartCard title="Daily calories" note={`Target ${t.kcal} · maintenance ${t.tdee}`}>
          <BarChart data={daily}>
            <CartesianGrid vertical={false} stroke="#eef0ea" />
            <XAxis dataKey="date" {...axis} minTickGap={16} /><YAxis {...axis} width={40} domain={[0, (m: number) => Math.ceil(Math.max(m, t.tdee + 100) / 500) * 500]} />
            <Tooltip {...tip} />
            <ReferenceLine y={t.tdee} stroke="#ef5b4c" strokeDasharray="2 4" />
            <ReferenceLine y={t.kcal} stroke="#9bc41a" strokeDasharray="5 5" />
            <RBar dataKey="kcal" name="kcal" fill="#121412" radius={[6, 6, 0, 0]} maxBarSize={22} />
          </BarChart>
        </ChartCard>

        <ChartCard title="Strength — max weight per session" note="Best set weight & estimated 1-rep max (Epley)" right={
          <select className="field-sm max-w-[220px]" value={exId} onChange={(e) => setExId(e.target.value)}>
            {allExercises(db).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>}>
          {ex.length ? (
            <LineChart data={ex}>
              <CartesianGrid vertical={false} stroke="#eef0ea" />
              <XAxis dataKey="date" {...axis} /><YAxis {...axis} width={36} />
              <Tooltip {...tip} /><Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Line dataKey="maxWeight" name="Max weight (kg)" stroke="#121412" strokeWidth={2.5} dot={{ r: 3 }} />
              <Line dataKey="best1rm" name="Est. 1RM (kg)" stroke="#9bc41a" strokeWidth={2} strokeDasharray="4 3" dot={false} />
            </LineChart>
          ) : <Empty text="No sets logged for this exercise in this range." />}
        </ChartCard>

        <ChartCard title="Weekly training volume" note="Sum of weight × reps across all sets">
          <BarChart data={weekly}>
            <CartesianGrid vertical={false} stroke="#eef0ea" />
            <XAxis dataKey="week" {...axis} /><YAxis {...axis} width={48} />
            <Tooltip {...tip} />
            <RBar dataKey="volume" name="Volume (kg)" fill="#c6f432" radius={[8, 8, 0, 0]} maxBarSize={36} />
          </BarChart>
        </ChartCard>

        <ChartCard title="Protein & water" note={`Protein goal ${t.protein} g · water ${(t.waterRest / 1000).toFixed(1)}–${(t.waterTraining / 1000).toFixed(1)} L`}>
          <LineChart data={daily}>
            <CartesianGrid vertical={false} stroke="#eef0ea" />
            <XAxis dataKey="date" {...axis} minTickGap={16} />
            <YAxis yAxisId="p" {...axis} width={36} /><YAxis yAxisId="w" orientation="right" {...axis} width={30} />
            <Tooltip {...tip} /><Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
            <ReferenceLine yAxisId="p" y={t.protein} stroke="#4f7cf7" strokeDasharray="4 4" />
            <Line yAxisId="p" dataKey="protein" name="Protein (g)" stroke="#4f7cf7" strokeWidth={2} dot={false} connectNulls />
            <Line yAxisId="w" dataKey="water" name="Water (L)" stroke="#38bdf8" strokeWidth={2} dot={false} connectNulls />
          </LineChart>
        </ChartCard>

        <ChartCard title="Sleep" note="Hours per night">
          <BarChart data={daily}>
            <CartesianGrid vertical={false} stroke="#eef0ea" />
            <XAxis dataKey="date" {...axis} minTickGap={16} /><YAxis {...axis} width={28} />
            <Tooltip {...tip} /><ReferenceLine y={8} stroke="#9bc41a" strokeDasharray="5 5" />
            <RBar dataKey="sleep" name="Sleep (h)" fill="#f6d24a" radius={[6, 6, 0, 0]} maxBarSize={22} />
          </BarChart>
        </ChartCard>

        {meas.length > 0 && (
          <ChartCard title="Body measurements" note="From weekly check-ins (cm)">
            <LineChart data={meas}>
              <CartesianGrid vertical={false} stroke="#eef0ea" />
              <XAxis dataKey="date" {...axis} /><YAxis {...axis} width={32} domain={["dataMin - 3", "dataMax + 3"]} allowDecimals={false} tickFormatter={(v: number) => String(Math.round(v))} />
              <Tooltip {...tip} /><Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Line dataKey="waist" name="Waist" stroke="#121412" strokeWidth={2} connectNulls />
              <Line dataKey="chest" name="Chest" stroke="#f7a335" strokeWidth={2} connectNulls />
              <Line dataKey="arms" name="Arms" stroke="#9bc41a" strokeWidth={2} connectNulls />
            </LineChart>
          </ChartCard>
        )}
      </div>

      <div className="card card-pad mt-4 overflow-x-auto">
        <SectionTitle>Weekly calorie balance</SectionTitle>
        <table className="w-full text-sm min-w-[420px]">
          <thead><tr className="text-left text-muted text-xs"><th className="py-2 font-medium">Week of</th><th className="font-medium">Avg intake</th><th className="font-medium">vs maintenance</th><th className="font-medium">Status</th></tr></thead>
          <tbody>
            {[...weekly].reverse().map((w) => (
              <tr key={w.week} className="border-t border-line">
                <td className="py-2.5 font-medium">{w.week}</td>
                <td>{w.avgKcal ? `${w.avgKcal.toLocaleString()} kcal` : "–"}</td>
                <td>{w.deficit === null ? "–" : w.deficit >= 0 ? `−${w.deficit}` : `+${-w.deficit}`}</td>
                <td>{w.status || "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ChartCard({ title, note, right, children }: { title: string; note?: string; right?: React.ReactNode; children: React.ReactElement }) {
  return (
    <div className="card card-pad min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div><h2 className="h2">{title}</h2>{note && <p className="text-xs text-muted">{note}</p>}</div>
        {right}
      </div>
      <div className="h-60 -ml-2"><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>
    </div>
  );
}

function Empty({ text = "No data yet — start logging and your trend will appear here." }: { text?: string }) {
  return <div className="h-full grid place-items-center text-sm text-muted text-center px-6">{text}</div>;
}
