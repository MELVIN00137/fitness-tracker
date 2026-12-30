import { NextResponse } from "next/server";
import { readDB } from "@/lib/storage";
import { currentWeight, dayTotals, dayVolume, isTrainingDay, streak, targets, classify } from "@/lib/nutrition";
import { splitForDate, splitByKey } from "@/lib/plan";
import { addDays, lastNDays } from "@/lib/dates";

/**
 * Read-only feed for the iPhone widget. It needs no key (widgets cannot hold one), so it returns
 * only day totals: no food names, notes, photos, body weight or anything that can be changed.
 *
 *   GET /api/widget?date=YYYY-MM-DD   (the widget's own local day)
 */
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const r1 = (n: number) => Math.round(n * 10) / 10;
const STEP_GOAL = 10000;

export async function GET(req: Request) {
  const headers = { "cache-control": "no-store", "access-control-allow-origin": "*" };
  const date = new URL(req.url).searchParams.get("date") ?? "";
  if (!DATE.test(date)) return NextResponse.json({ error: "date must be YYYY-MM-DD" }, { status: 400, headers });

  const db = await readDB();
  const start = db.profile.startDate;
  const d = db.days[date];
  const t = targets(db.profile, currentWeight(db, date));
  const tot = dayTotals(d);
  const split = d?.workout ? splitByKey(d.workout.dayKey) : splitForDate(date);
  const training = isTrainingDay(d) || split.exercises.length > 0;
  const sets = (d?.workout?.exercises ?? []).reduce((a, e) => a + e.sets.filter((s) => s.weight > 0 && s.reps > 0).length, 0);
  const exercises = (d?.workout?.exercises ?? []).filter((e) => e.sets.some((s) => s.weight > 0 && s.reps > 0)).length;

  return NextResponse.json(
    {
      date,
      start,
      before: date < start,
      split: split.key,
      kcal: { eaten: tot.kcal, target: t.kcal, maintenance: t.tdee },
      protein: { eaten: r1(tot.protein), target: t.protein },
      carbs: { eaten: r1(tot.carbs), target: t.carbs },
      fat: { eaten: r1(tot.fat), target: t.fat },
      water: { ml: d?.waterMl ?? 0, target: training ? t.waterTraining : t.waterRest },
      steps: { count: d?.steps ?? 0, goal: STEP_GOAL },
      balance: !tot.kcal ? "No food logged" : d?.meals.dinner?.kcal ? classify(tot.kcal, t.tdee).label : "Day in progress",
      workout: { exercises, sets, volume: dayVolume(d) },
      week: lastNDays(date, 7).map((k) => {
        const x = dayTotals(db.days[k]);
        return { d: k, kcal: k < start ? null : x.kcal, protein: k < start ? null : r1(x.protein) };
      }),
      streak: date < start ? 0 : streak(db, date),
      tomorrow: splitForDate(addDays(date, 1)).key,
    },
    { headers },
  );
}
