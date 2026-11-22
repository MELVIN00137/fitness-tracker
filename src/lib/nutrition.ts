import type { DB, DayLog, Goal, Meal, Profile } from "./types";
import { addDays, daysBetween, lastNDays } from "./dates";
import { EXERCISES } from "./plan";

export const GOALS: Record<Goal, { label: string; offset: number; proteinPerKg: number; desc: string }> = {
  aggressive_cut: { label: "Aggressive cut", offset: -750, proteinPerKg: 2.2, desc: "~0.7 kg/week loss" },
  cut: { label: "Moderate cut", offset: -450, proteinPerKg: 2.0, desc: "~0.4–0.5 kg/week loss" },
  maintain: { label: "Recomp / maintain", offset: 0, proteinPerKg: 1.8, desc: "Hold weight, build slowly" },
  bulk: { label: "Lean bulk", offset: 250, proteinPerKg: 1.8, desc: "~0.25 kg/week gain" },
};

export const ACTIVITY = [
  { v: 1.2, label: "Sedentary" },
  { v: 1.375, label: "Light (1–3 sessions/wk)" },
  { v: 1.55, label: "Moderate (4–5 sessions/wk)" },
  { v: 1.725, label: "Very active (6–7 sessions/wk)" },
];

/** Most recent known body weight on or before `date` (weekly check-ins + daily weigh-ins). */
export function currentWeight(db: DB, date?: string): number {
  const pts = weightSeries(db).filter((p) => !date || p.date <= date);
  return pts.length ? pts[pts.length - 1].weight : db.profile.startWeight;
}

export function weightSeries(db: DB): { date: string; weight: number; checkin: boolean }[] {
  const m = new Map<string, { date: string; weight: number; checkin: boolean }>();
  for (const d of Object.values(db.days)) if (d.weight) m.set(d.date, { date: d.date, weight: d.weight, checkin: false });
  for (const c of db.checkins) m.set(c.date, { date: c.date, weight: c.weight, checkin: true });
  return [...m.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function bmr(p: Profile, weight: number): number {
  return 10 * weight + 6.25 * p.heightCm - 5 * p.age + (p.sex === "male" ? 5 : -161);
}

export type Targets = {
  bmr: number; tdee: number; kcal: number; protein: number; fat: number; carbs: number;
  waterRest: number; waterTraining: number; weight: number;
};

export function targets(p: Profile, weight: number): Targets {
  const b = bmr(p, weight);
  const tdee = Math.round((b * p.activity) / 10) * 10;
  const g = GOALS[p.goal];
  const kcal = Math.round((tdee + g.offset) / 50) * 50;
  const protein = Math.round((weight * g.proteinPerKg) / 5) * 5;
  const fat = Math.round((weight * 0.8) / 5) * 5;
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4 / 5) * 5);
  const waterRest = Math.round((weight * 35) / 100) * 100;
  return { bmr: Math.round(b), tdee, kcal, protein, fat, carbs, waterRest, waterTraining: waterRest + 600, weight };
}

export function dayTotals(d?: DayLog): Meal {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  if (!d) return t;
  for (const m of Object.values(d.meals)) {
    if (!m) continue;
    t.kcal += m.kcal || 0; t.protein += m.protein || 0; t.carbs += m.carbs || 0; t.fat += m.fat || 0;
  }
  return t;
}

export type Balance = { label: string; tone: "lime" | "green" | "amber" | "red" | "blue" | "gray"; diff: number; hint: string };

/** Classify a day's intake against maintenance (TDEE). diff < 0 => deficit. */
export function classify(intake: number, tdee: number): Balance {
  const diff = Math.round(intake - tdee);
  const a = -diff;
  if (intake <= 0) return { label: "No food logged", tone: "gray", diff: 0, hint: "Log your meals to see your balance." };
  if (diff > 150) return { label: "Calorie surplus", tone: "blue", diff, hint: `${diff} kcal above maintenance — weight gain territory.` };
  if (a <= 150) return { label: "Maintenance", tone: "gray", diff, hint: "Roughly at maintenance — weight should hold steady." };
  if (a <= 350) return { label: "Mild deficit", tone: "lime", diff, hint: `${a} kcal under maintenance — slow, easy fat loss (~${(a * 7 / 7700).toFixed(2)} kg/wk).` };
  if (a <= 650) return { label: "Moderate deficit", tone: "green", diff, hint: `${a} kcal under maintenance — the sweet spot for losing fat and keeping muscle (~${(a * 7 / 7700).toFixed(2)} kg/wk).` };
  if (a <= 1000) return { label: "Strong deficit", tone: "amber", diff, hint: `${a} kcal under maintenance — fast loss, keep protein high and watch your strength.` };
  return { label: "Very aggressive deficit", tone: "red", diff, hint: `${a} kcal under maintenance — too steep for a lifter; risk of muscle loss. Eat a bit more.` };
}

export const isTrainingDay = (d?: DayLog) => !!d?.workout && d.workout.exercises.some((e) => e.sets.some((s) => s.weight > 0 || s.reps > 0));

export function hasData(d?: DayLog): boolean {
  if (!d) return false;
  return dayTotals(d).kcal > 0 || d.waterMl > 0 || !!d.weight || isTrainingDay(d) || !!d.sleepH || !!d.steps;
}

export function streak(db: DB, today: string): number {
  let k = hasData(db.days[today]) ? today : addDays(today, -1);
  let n = 0;
  while (hasData(db.days[k])) { n++; k = addDays(k, -1); }
  return n;
}

// ---------- Strength ----------
export const e1rm = (w: number, r: number) => (r > 0 && w > 0 ? w * (1 + Math.min(r, 15) / 30) : 0);

export type ExerciseDay = { date: string; maxWeight: number; best1rm: number; volume: number; topReps: number };

export function exerciseHistory(db: DB, id: string): ExerciseDay[] {
  const out: ExerciseDay[] = [];
  for (const d of Object.values(db.days)) {
    const ex = d.workout?.exercises.find((e) => e.id === id);
    if (!ex) continue;
    const sets = ex.sets.filter((s) => s.weight > 0 && s.reps > 0);
    if (!sets.length) continue;
    const maxWeight = Math.max(...sets.map((s) => s.weight));
    out.push({
      date: d.date,
      maxWeight,
      best1rm: Math.round(Math.max(...sets.map((s) => e1rm(s.weight, s.reps))) * 10) / 10,
      volume: sets.reduce((a, s) => a + s.weight * s.reps, 0),
      topReps: Math.max(...sets.filter((s) => s.weight === maxWeight).map((s) => s.reps)),
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** Is the given date's performance a PR vs all earlier dates? */
export function prFor(db: DB, id: string, date: string): { weight: boolean; e1rm: boolean } {
  const h = exerciseHistory(db, id);
  const cur = h.find((x) => x.date === date);
  if (!cur) return { weight: false, e1rm: false };
  const prev = h.filter((x) => x.date < date);
  if (!prev.length) return { weight: false, e1rm: false };
  return {
    weight: cur.maxWeight > Math.max(...prev.map((p) => p.maxWeight)),
    e1rm: cur.best1rm > Math.max(...prev.map((p) => p.best1rm)),
  };
}

/** Catalog exercise ids plus any custom ones that appear in the log (with their display names). */
export function allExercises(db: DB): { id: string; name: string }[] {
  const out = new Map(Object.values(EXERCISES).map((e) => [e.id, e.name]));
  for (const d of Object.values(db.days)) for (const e of d.workout?.exercises ?? []) if (!out.has(e.id)) out.set(e.id, e.name || e.id);
  return [...out].map(([id, name]) => ({ id, name }));
}

export function prsInRange(db: DB, from: string, to: string): { id: string; date: string; weight: number }[] {
  const res: { id: string; date: string; weight: number }[] = [];
  for (const { id } of allExercises(db)) {
    for (const h of exerciseHistory(db, id)) {
      if (h.date < from || h.date > to) continue;
      const pr = prFor(db, id, h.date);
      if (pr.weight || pr.e1rm) res.push({ id, date: h.date, weight: h.maxWeight });
    }
  }
  return res;
}

export function dayVolume(d?: DayLog): number {
  if (!d?.workout) return 0;
  return d.workout.exercises.reduce((a, e) => a + e.sets.reduce((b, s) => b + s.weight * s.reps, 0), 0);
}

export function weeklySummary(db: DB, end: string) {
  const days = lastNDays(end, 7);
  const logs = days.map((k) => db.days[k]);
  const ate = logs.filter((d) => dayTotals(d).kcal > 0);
  const avg = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
  const ws = weightSeries(db);
  const wNow = ws.filter((p) => p.date <= end).at(-1);
  const wPrev = ws.filter((p) => p.date <= addDays(end, -7)).at(-1);
  return {
    daysLogged: logs.filter(hasData).length,
    workouts: logs.filter(isTrainingDay).length,
    avgKcal: Math.round(avg(ate.map((d) => dayTotals(d).kcal))),
    avgProtein: Math.round(avg(ate.map((d) => dayTotals(d).protein))),
    avgWater: Math.round(avg(logs.filter((d) => d && d.waterMl > 0).map((d) => d!.waterMl))),
    avgSleep: Math.round(avg(logs.filter((d) => d?.sleepH).map((d) => d!.sleepH!)) * 10) / 10,
    weightChange: wNow && wPrev ? Math.round((wNow.weight - wPrev.weight) * 10) / 10 : null,
    prs: prsInRange(db, days[0], end).length,
    volume: logs.reduce((a, d) => a + dayVolume(d), 0),
  };
}

export function daysSinceCheckin(db: DB, today: string): number | null {
  const last = [...db.checkins].sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  return last ? daysBetween(last.date, today) : null;
}
