import type { DB, DayLog, FoodItem, IngestRecord, MealKey } from "./types";
import { MEALS } from "./types";
import { emptyDay } from "./defaults";
import { EXERCISES, exerciseInfo, slugify, splitForDate } from "./plan";
import { classify, currentWeight, dayTotals, isTrainingDay, targets } from "./nutrition";

// ---------- Payload (what the chat page sends after Claude has parsed a message) ----------

export type IngestFoodItem = Omit<FoodItem, "id">;
export type IngestPayload = {
  rid: string;
  text: string;
  food: { date: string; meal: MealKey; items: IngestFoodItem[] }[];
  workouts: { date: string; exerciseId: string | null; customName: string | null; variant: string | null; sets: { weight: number; reps: number }[]; cardioMin: number | null }[];
  water: { date: string; ml: number }[];
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MEAL_KEYS = MEALS.map((m) => m.key) as string[];

function num(v: unknown, max: number, digits = 1): number {
  const n = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN;
  if (!Number.isFinite(n) || n < 0) return 0;
  const f = 10 ** digits;
  return Math.round(Math.min(n, max) * f) / f;
}
function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
function arr(v: unknown, max: number): unknown[] {
  return Array.isArray(v) ? v.slice(0, max) : [];
}
function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
}

/** Validate and clamp an untrusted payload. Throws on structural problems. */
export function validateIngest(body: unknown): IngestPayload {
  const b = obj(body);
  const rid = str(b.rid, 64);
  if (!rid) throw new Error("rid required");
  const date = (v: unknown) => {
    const d = str(v, 10);
    if (!DATE.test(d)) throw new Error(`bad date: ${String(v)}`);
    return d;
  };
  const food = arr(b.food, 12).map((f) => {
    const o = obj(f);
    const meal = str(o.meal, 12);
    if (!MEAL_KEYS.includes(meal)) throw new Error(`bad meal: ${meal}`);
    const items = arr(o.items, 30).map((it) => {
      const i = obj(it);
      const name = str(i.name, 80);
      if (!name) throw new Error("food item without a name");
      const item: IngestFoodItem = {
        name,
        qty: str(i.qty, 60),
        kcal: num(i.kcal, 5000, 0),
        protein: num(i.protein, 500),
        carbs: num(i.carbs, 1000),
        fat: num(i.fat, 500),
      };
      if (i.fiber != null) item.fiber = num(i.fiber, 200);
      if (i.sugar != null) item.sugar = num(i.sugar, 500);
      if (i.sodium != null) item.sodium = num(i.sodium, 20000, 0);
      return item;
    });
    return { date: date(o.date), meal: meal as MealKey, items };
  }).filter((f) => f.items.length);
  const workouts = arr(b.workouts, 20).map((w) => {
    const o = obj(w);
    const exerciseId = str(o.exerciseId, 48) || null;
    const customName = str(o.customName, 60) || null;
    const sets = arr(o.sets, 20).map((s) => ({ weight: num(obj(s).weight, 1000, 2), reps: num(obj(s).reps, 200, 0) }))
      .filter((s) => s.reps > 0 || s.weight > 0);
    const cardioMin = o.cardioMin == null ? null : num(o.cardioMin, 600, 0) || null;
    if (!exerciseId && !customName && !cardioMin) throw new Error("workout entry without an exercise");
    return { date: date(o.date), exerciseId, customName, variant: str(o.variant, 40) || null, sets, cardioMin };
  });
  const water = arr(b.water, 10).map((w) => ({ date: date(obj(w).date), ml: num(obj(w).ml, 10000, 0) })).filter((w) => w.ml > 0);
  return { rid, text: str(b.text, 1000), food, workouts, water };
}

// ---------- Apply / undo ----------

const r1 = (n: number) => Math.round(n * 10) / 10;
const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

function dayOf(db: DB, date: string): DayLog {
  return (db.days[date] ??= emptyDay(date));
}

export type IngestResult = { ingestId: string; duplicate: boolean; lines: string[] };

/** Thrown for entries the tracker refuses (e.g. dated before the tracking start). */
export class IngestRejected extends Error {}

export function checkDates(db: DB, p: IngestPayload) {
  const start = db.profile.startDate;
  const early = [...p.food, ...p.workouts, ...p.water].find((x) => x.date < start);
  if (early) {
    const nice = new Date(start + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    throw new IngestRejected(`Tracking starts ${nice}, so nothing can be logged for ${early.date}.`);
  }
}

export function applyIngest(db: DB, p: IngestPayload): IngestResult {
  db.ingests ??= [];
  const dup = db.ingests.find((r) => r.rid === p.rid);
  if (dup) return { ingestId: dup.id, duplicate: true, lines: [] };
  checkDates(db, p);

  const rec: IngestRecord = { id: newId(), rid: p.rid, at: new Date().toISOString(), text: p.text, food: [], sets: [], createdExercises: [], cardio: [] };
  const water: { date: string; ml: number }[] = [];
  const lines: string[] = [];

  for (const f of p.food) {
    const day = dayOf(db, f.date);
    const meal = (day.meals[f.meal] ??= { kcal: 0, protein: 0, carbs: 0, fat: 0 });
    meal.items ??= [];
    for (const it of f.items) {
      const item: FoodItem = { id: newId(), ...it };
      meal.items.push(item);
      meal.kcal = Math.round((meal.kcal || 0) + item.kcal);
      meal.protein = r1((meal.protein || 0) + item.protein);
      meal.carbs = r1((meal.carbs || 0) + item.carbs);
      meal.fat = r1((meal.fat || 0) + item.fat);
      if (item.fiber) meal.fiber = r1((meal.fiber || 0) + item.fiber);
      rec.food.push({ date: f.date, meal: f.meal, itemId: item.id });
    }
    const kcal = f.items.reduce((a, i) => a + i.kcal, 0);
    lines.push(`${MEALS.find((m) => m.key === f.meal)!.label}: +${Math.round(kcal)} kcal (${f.items.map((i) => i.name).join(", ")})`);
  }

  for (const w of p.workouts) {
    const day = dayOf(db, w.date);
    day.workout ??= { dayKey: splitForDate(w.date).key, exercises: [] };
    if (w.cardioMin) {
      day.workout.cardioMin = (day.workout.cardioMin || 0) + w.cardioMin;
      rec.cardio.push({ date: w.date, min: w.cardioMin });
      lines.push(`Cardio: +${w.cardioMin} min`);
    }
    if (!w.sets.length) continue;
    const known = w.exerciseId && EXERCISES[w.exerciseId] ? w.exerciseId : null;
    const name = known ? undefined : (w.customName || w.exerciseId || "Exercise");
    const id = known ?? `custom_${slugify(name!)}`;
    let ex = day.workout.exercises.find((e) => e.id === id);
    if (!ex) {
      ex = { id, sets: [], ...(name ? { name } : {}) };
      day.workout.exercises.push(ex);
      rec.createdExercises.push({ date: w.date, exId: id });
    }
    if (w.variant) ex.variant = w.variant;
    for (const s of w.sets) {
      const sid = newId();
      const blank = ex.sets.findIndex((x) => !x.weight && !x.reps);
      if (blank >= 0) ex.sets[blank] = { ...s, sid };
      else ex.sets.push({ ...s, sid });
      rec.sets.push({ date: w.date, exId: id, sid });
    }
    lines.push(`${exerciseInfo(ex).name}: ${w.sets.map((s) => `${s.weight} kg × ${s.reps}`).join(", ")}`);
  }

  for (const w of p.water) {
    const day = dayOf(db, w.date);
    day.waterMl = (day.waterMl || 0) + w.ml;
    water.push(w);
    lines.push(`Water: +${w.ml} ml`);
  }

  rec.water = water;
  db.ingests.push(rec);
  if (db.ingests.length > 50) db.ingests.splice(0, db.ingests.length - 50);
  return { ingestId: rec.id, duplicate: false, lines };
}

export function undoIngest(db: DB, id: string): { ok: boolean; lines: string[] } {
  const rec = db.ingests?.find((r) => r.id === id);
  if (!rec || rec.undone) return { ok: false, lines: [] };
  const lines: string[] = [];
  for (const f of rec.food) {
    const meal = db.days[f.date]?.meals[f.meal];
    const idx = meal?.items?.findIndex((i) => i.id === f.itemId) ?? -1;
    if (!meal || idx < 0) continue;
    const [it] = meal.items!.splice(idx, 1);
    meal.kcal = Math.max(0, Math.round(meal.kcal - it.kcal));
    meal.protein = Math.max(0, r1(meal.protein - it.protein));
    meal.carbs = Math.max(0, r1(meal.carbs - it.carbs));
    meal.fat = Math.max(0, r1(meal.fat - it.fat));
    if (it.fiber && meal.fiber) meal.fiber = Math.max(0, r1(meal.fiber - it.fiber));
    lines.push(`Removed ${it.name}`);
  }
  for (const s of rec.sets) {
    const ex = db.days[s.date]?.workout?.exercises.find((e) => e.id === s.exId);
    if (!ex) continue;
    const before = ex.sets.length;
    ex.sets = ex.sets.filter((x) => x.sid !== s.sid);
    if (ex.sets.length < before) lines.push(`Removed a set of ${exerciseInfo(ex).name}`);
  }
  for (const c of rec.createdExercises) {
    const w = db.days[c.date]?.workout;
    if (!w) continue;
    w.exercises = w.exercises.filter((e) => e.id !== c.exId || e.sets.some((x) => x.weight || x.reps));
  }
  for (const c of rec.cardio) {
    const w = db.days[c.date]?.workout;
    if (w?.cardioMin) w.cardioMin = Math.max(0, w.cardioMin - c.min) || undefined;
  }
  for (const w of rec.water ?? []) {
    const d = db.days[w.date];
    if (d) d.waterMl = Math.max(0, d.waterMl - w.ml);
  }
  rec.undone = true;
  return { ok: true, lines };
}

// ---------- Day summary (context for Claude + confirmation card) ----------

export function daySummary(db: DB, date: string) {
  const d = db.days[date] ?? emptyDay(date);
  const t = targets(db.profile, currentWeight(db, date));
  const tot = dayTotals(d);
  const training = isTrainingDay(d) || splitForDate(date).exercises.length > 0;
  return {
    date,
    targets: { kcal: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat, water: training ? t.waterTraining : t.waterRest, maintenance: t.tdee },
    eaten: { kcal: tot.kcal, protein: r1(tot.protein), carbs: r1(tot.carbs), fat: r1(tot.fat) },
    // Rate the deficit only once dinner is in; earlier in the day the number is misleading.
    balance: !tot.kcal ? "No food logged" : d.meals.dinner?.kcal ? classify(tot.kcal, t.tdee).label : "Day in progress",
    waterMl: d.waterMl,
    meals: Object.fromEntries(MEALS.map((m) => [m.key, (d.meals[m.key]?.items ?? []).map((i) => `${i.name} (${i.qty}, ${i.kcal} kcal)`)])),
    splitDay: (d.workout ? d.workout.dayKey : splitForDate(date).key),
    workout: (d.workout?.exercises ?? []).filter((e) => e.sets.some((s) => s.weight || s.reps)).map((e) => ({
      exercise: exerciseInfo(e).name,
      sets: e.sets.filter((s) => s.weight || s.reps).map((s) => `${s.weight}x${s.reps}`).join(", "),
    })),
  };
}
