"use client";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Clock, Coffee, Moon, Sandwich, Cookie, UserRound, X, MessageSquare } from "lucide-react";
import { useStore } from "./store";
import { Bar, Num } from "./ui";
import { MEALS, type MealKey, type Meal } from "@/lib/types";
import { currentWeight, dayTotals, GOALS, hasData, isTrainingDay } from "@/lib/nutrition";
import { fmt, fromKey, toKey } from "@/lib/dates";

export function ProfileCard() {
  const { db, date, targetsFor } = useStore();
  const p = db.profile;
  const w = currentWeight(db, date);
  const t = targetsFor(date);
  const lost = Math.round((p.startWeight - w) * 10) / 10;
  const toGo = Math.round((w - p.targetWeight) * 10) / 10;
  const bmi = w / (p.heightCm / 100) ** 2;
  return (
    <div className="card card-pad">
      <div className="flex items-center gap-3">
        <span className="grid size-14 place-items-center rounded-full bg-lime text-ink"><UserRound size={26} /></span>
        <div>
          <p className="font-bold text-lg leading-tight">{p.name || "My profile"}</p>
          <p className="text-sm text-muted">{p.age} years · {GOALS[p.goal].label}</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 mt-5 text-sm">
        <div><p className="label">Height</p><p className="font-bold">{p.heightCm} cm</p></div>
        <div><p className="label">Weight</p><p className="font-bold">{w.toFixed(1)} kg</p></div>
        <div><p className="label">BMI</p><p className="font-bold">{bmi.toFixed(1)}</p></div>
      </div>
      <div className="mt-4 rounded-2xl bg-panel p-3 text-sm flex flex-col gap-2">
        <div className="flex justify-between"><span className="text-muted">Goal weight</span><b>{p.targetWeight} kg</b></div>
        <Bar value={Math.max(0, p.startWeight - w)} max={Math.max(0.1, p.startWeight - p.targetWeight)} />
        <div className="flex justify-between text-xs text-muted">
          <span>{lost >= 0 ? `${lost} kg lost` : `${-lost} kg gained`}</span>
          <span>{toGo > 0 ? `${toGo} kg to go` : "Goal reached 🎉"}</span>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-2xl bg-panel p-3"><p className="text-muted">Maintenance</p><p className="text-base font-bold">{t.tdee.toLocaleString()} kcal</p></div>
        <div className="rounded-2xl bg-lime-soft p-3"><p className="text-muted">Daily target</p><p className="text-base font-bold">{t.kcal.toLocaleString()} kcal</p></div>
      </div>
    </div>
  );
}

const mealIcon: Record<MealKey, typeof Coffee> = { breakfast: Coffee, lunch: Sandwich, dinner: Moon, snacks: Cookie };

export function MealPlan() {
  const { date, day, updateDay, targetsFor } = useStore();
  const d = day(date);
  const t = targetsFor(date);
  const tot = dayTotals(d);
  const fiber = Math.round(Object.values(d.meals).reduce((a, m) => a + (m?.fiber ?? 0), 0) * 10) / 10;
  const removeItem = (k: MealKey, id: string) =>
    updateDay(date, (x) => {
      const m = x.meals[k];
      const it = m?.items?.find((i) => i.id === id);
      if (!m || !it) return x;
      const r1 = (n: number) => Math.max(0, Math.round(n * 10) / 10);
      return { ...x, meals: { ...x.meals, [k]: {
        ...m,
        items: m.items!.filter((i) => i.id !== id),
        kcal: Math.max(0, Math.round(m.kcal - it.kcal)),
        protein: r1(m.protein - it.protein), carbs: r1(m.carbs - it.carbs), fat: r1(m.fat - it.fat),
        ...(m.fiber !== undefined ? { fiber: r1(m.fiber - (it.fiber ?? 0)) } : {}),
      } } };
    });
  const setMeal = (k: MealKey, patch: Partial<Meal>) =>
    updateDay(date, (x) => {
      const cur: Meal = x.meals[k] ?? { kcal: 0, protein: 0, carbs: 0, fat: 0 };
      return { ...x, meals: { ...x.meals, [k]: { ...cur, ...patch } } };
    });
  return (
    <div className="card card-pad">
      <div className="flex items-center justify-between mb-1">
        <h2 className="text-xl font-bold">My meals</h2>
        <span className="chip bg-ink text-white">{tot.kcal} / {t.kcal} kcal</span>
      </div>
      <p className="text-xs text-muted mb-4">{fmt(date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })} · protein / carbs / fat in grams</p>
      <div className="flex flex-col gap-3">
        {MEALS.map(({ key, label, time }) => {
          const m = d.meals[key];
          const Icon = mealIcon[key];
          return (
            <div key={key} className="rounded-3xl border border-line p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="grid size-8 place-items-center rounded-full bg-lime-soft"><Icon size={15} /></span>
                  <div>
                    <p className="font-semibold leading-tight">{label}</p>
                    <p className="text-[11px] text-muted flex items-center gap-1"><Clock size={10} />{time}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1 w-28">
                  <Num value={m?.kcal} placeholder="0" step={10} onChange={(v) => setMeal(key, { kcal: v ?? 0 })} className="field-sm text-right text-lg! font-bold py-1.5!" ariaLabel={`${label} kcal`} />
                  <span className="text-xs text-muted">kcal</span>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5 mt-2.5">
                {(["protein", "carbs", "fat"] as const).map((f) => (
                  <label key={f} className="flex flex-col gap-0.5">
                    <span className="text-[10px] uppercase tracking-wide text-muted">{f}</span>
                    <Num value={m?.[f]} placeholder="0" onChange={(v) => setMeal(key, { [f]: v ?? 0 })} ariaLabel={`${label} ${f} grams`} />
                  </label>
                ))}
              </div>
              {!!m?.items?.length && (
                <ul className="mt-2.5 flex flex-col gap-1">
                  {m.items.map((it) => (
                    <li key={it.id} className="flex items-center gap-2 rounded-xl bg-panel px-2.5 py-1.5 text-xs">
                      <MessageSquare size={11} className="text-muted shrink-0" aria-label="Logged from chat" />
                      <span className="min-w-0 flex-1 truncate"><b className="font-semibold">{it.name}</b> <span className="text-muted">· {it.qty}</span></span>
                      <span className="tabular-nums shrink-0">{it.kcal} kcal · {it.protein}P</span>
                      <button aria-label={`Remove ${it.name}`} onClick={() => removeItem(key, it.id)} className="p-0.5 rounded-full text-muted hover:text-red cursor-pointer"><X size={13} /></button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-5 flex flex-col gap-3">
        <h3 className="font-semibold">Macro analysis</h3>
        {[
          { k: "Protein", v: tot.protein, m: t.protein, c: "var(--blue)" },
          { k: "Carbs", v: tot.carbs, m: t.carbs, c: "var(--orange)" },
          { k: "Fat", v: tot.fat, m: t.fat, c: "var(--red)" },
          { k: "Fiber", v: fiber, m: Math.round((t.kcal / 1000) * 14), c: "var(--green)" },
        ].map((x) => (
          <div key={x.k} className="text-sm">
            <div className="flex justify-between mb-1"><span>{x.k}</span><span className="text-muted tabular-nums">{x.v} / {x.m} g</span></div>
            <Bar value={x.v} max={x.m} color={x.c} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function MonthCalendar({ onPick }: { onPick?: (k: string) => void }) {
  const { db, date, setDate, start, maxDay } = useStore();
  const [month, setMonth] = useState(() => date.slice(0, 7));
  const first = fromKey(`${month}-01`);
  const lead = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => toKey(new Date(first.getFullYear(), first.getMonth(), i + 1)))];
  const shift = (n: number) => { const d = new Date(first.getFullYear(), first.getMonth() + n, 1); setMonth(toKey(d).slice(0, 7)); };
  return (
    <div className="card card-pad">
      <div className="flex items-center justify-between mb-3">
        <h2 className="h2">Attendance</h2>
        <div className="flex items-center gap-1 text-sm font-medium">
          <button aria-label="Previous month" onClick={() => shift(-1)} className="p-1 rounded-full hover:bg-panel cursor-pointer"><ChevronLeft size={16} /></button>
          {first.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
          <button aria-label="Next month" onClick={() => shift(1)} className="p-1 rounded-full hover:bg-panel cursor-pointer"><ChevronRight size={16} /></button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((w) => <span key={w} className="text-muted py-1">{w}</span>)}
        {cells.map((k, i) => {
          if (!k) return <span key={i} />;
          const d = db.days[k];
          const trained = isTrainingDay(d);
          const logged = hasData(d);
          const future = k > maxDay || k < start;
          return (
            <button key={k} disabled={future} onClick={() => { setDate(k); onPick?.(k); }}
              className={`mx-auto grid size-8 place-items-center rounded-full text-[13px] cursor-pointer disabled:cursor-default disabled:opacity-30
                ${trained ? "bg-lime font-semibold" : logged ? "bg-lime-soft" : ""}
                ${k === date ? "ring-2 ring-ink" : ""} ${k === maxDay && !trained ? "font-bold" : ""}`}>
              {Number(k.slice(8))}
            </button>
          );
        })}
      </div>
      <div className="flex gap-4 mt-3 text-[11px] text-muted">
        <span className="flex items-center gap-1"><i className="size-2.5 rounded-full bg-lime inline-block" />Workout</span>
        <span className="flex items-center gap-1"><i className="size-2.5 rounded-full bg-lime-soft inline-block" />Logged</span>
        <span className="flex items-center gap-1"><i className="size-2.5 rounded-full ring-2 ring-ink inline-block" />Selected</span>
      </div>
    </div>
  );
}
