"use client";
import { useStore } from "./store";
import { PageHeader } from "./Header";
import { MonthCalendar } from "./RightPanel";
import type { View } from "./Shell";
import { classify, dayTotals, dayVolume, hasData, isTrainingDay } from "@/lib/nutrition";
import { splitByKey } from "@/lib/plan";
import { fmt } from "@/lib/dates";

export default function HistoryView({ go }: { go: (v: View) => void }) {
  const { db, targetsFor } = useStore();
  const days = Object.values(db.days).filter(hasData).sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div>
      <PageHeader title="History" sub="Tap a day to open it on the dashboard" right={<button onClick={exportCsv(db)} className="btn-ghost">Export CSV</button>} />
      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <div><MonthCalendar onPick={() => go("home")} /></div>
        <div className="card card-pad overflow-x-auto">
          {days.length === 0 && <p className="text-sm text-muted">Nothing logged yet.</p>}
          <table className="w-full text-sm min-w-[560px]">
            <thead><tr className="text-left text-xs text-muted"><th className="py-2 font-medium">Date</th><th className="font-medium">Calories</th><th className="font-medium">Protein</th><th className="font-medium">Water</th><th className="font-medium">Workout</th><th className="font-medium">Balance</th></tr></thead>
            <tbody>
              {days.map((d) => {
                const tot = dayTotals(d);
                const t = targetsFor(d.date);
                return (
                  <tr key={d.date} className="border-t border-line">
                    <td className="py-2.5 font-medium">{fmt(d.date, { weekday: "short", day: "numeric", month: "short" })}</td>
                    <td>{tot.kcal || "–"}</td>
                    <td>{tot.protein ? `${tot.protein} g` : "–"}</td>
                    <td>{d.waterMl ? `${(d.waterMl / 1000).toFixed(1)} L` : "–"}</td>
                    <td>{isTrainingDay(d) ? `${splitByKey(d.workout!.dayKey).short} · ${dayVolume(d).toLocaleString()} kg` : "–"}</td>
                    <td className="text-xs">{tot.kcal ? classify(tot.kcal, t.tdee).label : "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function exportCsv(db: ReturnType<typeof useStore>["db"]) {
  return () => {
    const rows = [["date", "breakfast_kcal", "lunch_kcal", "dinner_kcal", "snacks_kcal", "total_kcal", "protein_g", "carbs_g", "fat_g", "water_ml", "weight_kg", "sleep_h", "steps", "energy", "split_day", "exercise", "variant", "set", "weight", "reps"]];
    for (const d of Object.values(db.days).sort((a, b) => a.date.localeCompare(b.date))) {
      const t = dayTotals(d);
      const base = [d.date, d.meals.breakfast?.kcal ?? "", d.meals.lunch?.kcal ?? "", d.meals.dinner?.kcal ?? "", d.meals.snacks?.kcal ?? "", t.kcal, t.protein, t.carbs, t.fat, d.waterMl, d.weight ?? "", d.sleepH ?? "", d.steps ?? "", d.mood ?? ""].map(String);
      const sets = d.workout?.exercises.flatMap((e) => e.sets.filter((s) => s.weight || s.reps).map((s, i) => [d.workout!.dayKey, e.id, e.variant ?? "", String(i + 1), String(s.weight), String(s.reps)])) ?? [];
      if (!sets.length) rows.push([...base, "", "", "", "", "", ""]);
      else sets.forEach((s) => rows.push([...base, ...s]));
    }
    const csv = rows.map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `fittrack-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };
}
