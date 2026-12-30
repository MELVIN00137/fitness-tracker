"use client";
import { useMemo } from "react";
import { ArrowRight, CalendarClock, Droplet, Flame, Footprints, Moon, Beef, Scale, Trophy, Zap, Plus, Minus } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useStore } from "./store";
import { DateNav } from "./Header";
import { Bar, Num, Ring, SectionTitle, toneClass } from "./ui";
import { MealPlan, ProfileCard, MonthCalendar } from "./RightPanel";
import type { View } from "./Shell";
import { classify, currentWeight, dayTotals, daysSinceCheckin, isTrainingDay, prFor, streak, weeklySummary } from "@/lib/nutrition";
import { exerciseInfo, isRest, splitByKey, splitForDate } from "@/lib/plan";
import { daysBetween, fmt, lastNDays } from "@/lib/dates";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function HomeView({ go }: { go: (v: View) => void }) {
  const { db, date, today, start, day, updateDay, targetsFor } = useStore();
  const d = day(date);
  const t = targetsFor(date);
  const tot = dayTotals(d);
  const dayDone = date !== today || !!d.meals.dinner?.kcal;
  const bal = dayDone
    ? classify(tot.kcal, t.tdee)
    : { label: "Day in progress", tone: "gray" as const, diff: tot.kcal - t.tdee, hint: `Your deficit is rated once dinner is logged. If you hit your ${t.kcal.toLocaleString()} kcal target, that's a moderate deficit (−${t.tdee - t.kcal} kcal).` };
  const split = d.workout ? splitByKey(d.workout.dayKey) : splitForDate(date);
  const training = !isRest(split);
  const waterGoal = training ? t.waterTraining : t.waterRest;
  const week = weeklySummary(db, date);
  const sinceCheckin = daysSinceCheckin(db, today);
  const st = streak(db, today);
  const weight = currentWeight(db, date);

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 flex flex-col gap-4">
        {/* Header */}
        <div className="card card-pad flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-bold">{greeting()}{db.profile.name ? `, ${db.profile.name}` : ""} 👋</h1>
            <p className="text-sm text-muted">
              {fmt(date, { weekday: "long", day: "numeric", month: "long" })} · {training ? `${split.short} day — let's get after it` : "Rest day — recover well"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {st > 0 && <span className="chip bg-lime-soft text-ink"><Zap size={13} /> {st}-day streak</span>}
            <DateNav />
          </div>
        </div>

        {today < start && (
          <div className="card card-pad flex items-center gap-3 bg-lime!">
            <span className="grid size-10 place-items-center rounded-2xl bg-ink text-lime"><CalendarClock size={20} /></span>
            <div>
              <p className="font-bold">Tracking starts {fmt(start, { weekday: "long", day: "numeric", month: "short" })}: {daysBetween(today, start)} {daysBetween(today, start) === 1 ? "day" : "days"} to go</p>
              <p className="text-sm text-ink/70">Day one is a {splitForDate(start).short.toLowerCase()} day. Log your weight that morning in Weekly check-in so your progress counts from there.</p>
            </div>
          </div>
        )}

        {today >= start && (sinceCheckin === null || sinceCheckin >= 7) && date === today && (
          <button onClick={() => go("checkin")} className="card card-pad flex items-center justify-between gap-3 text-left bg-lime! cursor-pointer">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-2xl bg-ink text-lime"><Scale size={20} /></span>
              <div>
                <p className="font-bold">Weekly weigh-in due</p>
                <p className="text-sm text-ink/70">{sinceCheckin === null ? "Log your first check-in to start your weight trend." : `Last check-in was ${sinceCheckin} days ago.`} Your targets update from it.</p>
              </div>
            </div>
            <ArrowRight />
          </button>
        )}

        {/* Stat tiles */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          <Tile icon={<Droplet size={18} />} iconBg="bg-sky-100 text-sky-600" value={(d.waterMl / 1000).toFixed(2)} unit="L" label={`Water · goal ${(waterGoal / 1000).toFixed(1)} L`} pct={d.waterMl / waterGoal} />
          <Tile icon={<Flame size={18} />} iconBg="bg-orange-100 text-orange-500" value={tot.kcal.toLocaleString()} unit="kcal" label={`Calories · goal ${t.kcal.toLocaleString()}`} pct={tot.kcal / t.kcal} />
          <Tile icon={<Beef size={18} />} iconBg="bg-rose-100 text-rose-500" value={String(tot.protein)} unit="g" label={`Protein · goal ${t.protein} g`} pct={tot.protein / t.protein} />
          <Tile icon={<Moon size={18} />} iconBg="bg-amber-100 text-amber-600" value={d.sleepH ? String(d.sleepH) : "–"} unit="h" label="Hours sleeping" pct={(d.sleepH ?? 0) / 8} />
        </div>

        <div className="xl:hidden"><MealPlan /></div>

        <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
          {/* Body overview */}
          <div className="rounded-[28px] bg-ink text-white p-6 flex flex-col gap-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm text-white/60">Energy balance vs maintenance ({t.tdee.toLocaleString()} kcal)</p>
                <span className={`chip mt-2 ${toneClass[bal.tone]}`}>{bal.label}{tot.kcal > 0 && dayDone && ` · ${bal.diff > 0 ? "+" : ""}${bal.diff} kcal`}</span>
              </div>
            </div>
            <div className="text-center">
              <p className="text-sm text-white/60">{tot.kcal <= t.kcal ? "Left to eat today" : "Over today's target"}</p>
              <p className="text-5xl font-bold tracking-tight mt-1">{Math.abs(t.kcal - tot.kcal).toLocaleString()}<span className="text-xl text-white/60"> kcal</span></p>
              <p className="text-xs text-white/50 mt-2 max-w-sm mx-auto">{bal.hint}</p>
            </div>
            <div className="flex justify-around">
              {[
                { k: "Protein", v: tot.protein, m: t.protein, c: "var(--lime)" },
                { k: "Carbs", v: tot.carbs, m: t.carbs, c: "#f6d24a" },
                { k: "Fat", v: tot.fat, m: t.fat, c: "var(--red)" },
              ].map((x) => (
                <div key={x.k} className="flex flex-col items-center gap-2">
                  <Ring value={x.v} max={x.m} color={x.c} size={70}>{Math.round((x.v / x.m) * 100) || 0}%</Ring>
                  <span className="text-xs text-white/70">{x.k} <span className="text-white/40">{x.v}/{x.m}g</span></span>
                </div>
              ))}
            </div>
          </div>

          {/* Daily targets */}
          <div className="flex flex-col">
            <SectionTitle>My daily target</SectionTitle>
            <div className="grid grid-cols-2 gap-3 flex-1">
              <div className="card p-4 flex flex-col gap-2">
                <div className="flex justify-between font-semibold">Water <Droplet size={18} className="text-sky-500" /></div>
                <p className="label">{d.waterMl} / {waterGoal} ml</p>
                <Bar value={d.waterMl} max={waterGoal} color="#38bdf8" />
                <div className="flex gap-1.5 mt-auto">
                  <button aria-label="Remove 250 ml" onClick={() => updateDay(date, (x) => ({ ...x, waterMl: Math.max(0, x.waterMl - 250) }))} className="btn-ghost px-2! py-1.5!"><Minus size={14} /></button>
                  <button onClick={() => updateDay(date, (x) => ({ ...x, waterMl: x.waterMl + 250 }))} className="btn-lime flex-1 px-2! py-1.5! text-xs!">+250</button>
                  <button onClick={() => updateDay(date, (x) => ({ ...x, waterMl: x.waterMl + 500 }))} className="btn-lime flex-1 px-2! py-1.5! text-xs!">+500</button>
                </div>
              </div>
              <div className="card p-4 flex flex-col gap-2">
                <div className="flex justify-between font-semibold">Weight <Scale size={18} className="text-orange" /></div>
                <p className="label">Today&apos;s weigh-in (optional)</p>
                <div className="flex items-center gap-2 mt-auto">
                  <Num value={d.weight} step={0.1} placeholder={weight.toFixed(1)} onChange={(v) => updateDay(date, (x) => ({ ...x, weight: v }))} ariaLabel="Body weight kg" />
                  <span className="text-sm text-muted">kg</span>
                </div>
              </div>
              <div className="card p-4 flex flex-col gap-2">
                <div className="flex justify-between font-semibold">Activity <Footprints size={18} className="text-green" /></div>
                <label className="label">Steps</label>
                <Num value={d.steps} placeholder="e.g. 8000" step={100} onChange={(v) => updateDay(date, (x) => ({ ...x, steps: v }))} ariaLabel="Steps" />
                <label className="label">Sleep (hours)</label>
                <Num value={d.sleepH} placeholder="e.g. 7.5" step={0.5} onChange={(v) => updateDay(date, (x) => ({ ...x, sleepH: v }))} ariaLabel="Sleep hours" />
              </div>
              <div className="card p-4 flex flex-col gap-2">
                <div className="flex justify-between font-semibold">Energy <Zap size={18} className="text-amber-500" /></div>
                <p className="label">How do you feel today?</p>
                <div className="grid grid-cols-5 gap-1 mt-auto">
                  {["😫", "😕", "😐", "🙂", "🔥"].map((e, i) => (
                    <button key={i} aria-label={`Energy ${i + 1} of 5`} onClick={() => updateDay(date, (x) => ({ ...x, mood: x.mood === i + 1 ? undefined : i + 1 }))}
                      className={`aspect-square rounded-xl text-lg cursor-pointer ${d.mood === i + 1 ? "bg-lime" : "bg-panel hover:bg-line"}`}>{e}</button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <WeeklyChart />

        <div className="grid gap-4 lg:grid-cols-2">
          <TodayWorkoutCard go={go} />
          <div className="card card-pad">
            <SectionTitle right={<span className="label">last 7 days</span>}>Weekly summary</SectionTitle>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <Stat k="Days logged" v={`${week.daysLogged}/7`} />
              <Stat k="Workouts" v={`${week.workouts}`} />
              <Stat k="Avg calories" v={week.avgKcal ? week.avgKcal.toLocaleString() : "–"} sub={week.avgKcal ? classify(week.avgKcal, t.tdee).label : undefined} />
              <Stat k="Avg protein" v={week.avgProtein ? `${week.avgProtein} g` : "–"} />
              <Stat k="Weight change" v={week.weightChange === null ? "–" : `${week.weightChange > 0 ? "+" : ""}${week.weightChange} kg`} />
              <Stat k="PRs hit" v={`${week.prs}`} icon={<Trophy size={14} className="text-orange" />} />
            </div>
          </div>
        </div>
      </div>

      {/* Right panel */}
      <div className="flex flex-col gap-4 min-w-0">
        <ProfileCard />
        <div className="hidden xl:block"><MealPlan /></div>
        <MonthCalendar />
      </div>
    </div>
  );
}

function Tile({ icon, iconBg, value, unit, label, pct }: { icon: React.ReactNode; iconBg: string; value: string; unit: string; label: string; pct: number }) {
  return (
    <div className="card p-4 sm:p-5 flex flex-col gap-2">
      <div className="flex items-start justify-between">
        <p className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums">{value}<span className="text-sm font-semibold text-muted ml-1">{unit}</span></p>
        <span className={`grid size-9 place-items-center rounded-full ${iconBg}`}>{icon}</span>
      </div>
      <p className="text-xs text-muted">{label}</p>
      <Bar value={pct} max={1} />
    </div>
  );
}

function Stat({ k, v, sub, icon }: { k: string; v: string; sub?: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-panel p-3">
      <p className="label flex items-center gap-1">{icon}{k}</p>
      <p className="text-lg font-bold">{v}</p>
      {sub && <p className="text-[11px] text-muted">{sub}</p>}
    </div>
  );
}

function WeeklyChart() {
  const { db, date, targetsFor } = useStore();
  const t = targetsFor(date);
  const data = useMemo(() => lastNDays(date, 7).map((k) => {
    const d = db.days[k];
    return { day: fmt(k, { weekday: "short" }), kcal: dayTotals(d).kcal || null, water: d?.waterMl ? d.waterMl / 1000 : null };
  }), [db, date]);
  return (
    <div className="card card-pad">
      <SectionTitle right={<div className="flex gap-3 text-xs text-muted"><span className="flex items-center gap-1"><i className="size-2 rounded-full bg-ink inline-block" />Calories</span><span className="flex items-center gap-1"><i className="size-2 rounded-full bg-lime inline-block" />Target</span></div>}>Calorie activity</SectionTitle>
      <div className="h-56 -ml-3">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#c6f432" stopOpacity={0.6} />
                <stop offset="100%" stopColor="#c6f432" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="#eef0ea" />
            <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={12} stroke="#8a8f88" />
            <YAxis tickLine={false} axisLine={false} fontSize={11} stroke="#8a8f88" width={44} />
            <Tooltip contentStyle={{ borderRadius: 14, border: "none", boxShadow: "0 6px 24px rgba(0,0,0,.1)" }} formatter={(v) => [`${v} kcal`, "Calories"]} />
            <ReferenceLine y={t.kcal} stroke="#9bc41a" strokeDasharray="5 5" />
            <ReferenceLine y={t.tdee} stroke="#ef5b4c" strokeDasharray="2 4" label={{ value: "maintenance", fontSize: 10, fill: "#ef5b4c", position: "insideTopRight" }} />
            <Area type="monotone" dataKey="kcal" stroke="#121412" strokeWidth={2.5} fill="url(#g1)" connectNulls dot={{ r: 3, fill: "#121412" }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function TodayWorkoutCard({ go }: { go: (v: View) => void }) {
  const { db, date, day } = useStore();
  const d = day(date);
  const split = d.workout ? splitByKey(d.workout.dayKey) : splitForDate(date);
  const done = isTrainingDay(d);
  return (
    <div className="card card-pad flex flex-col">
      <SectionTitle right={<button onClick={() => go("workout")} className="btn-dark py-2! flex items-center gap-1">{done ? "Edit" : "Start"} <ArrowRight size={15} /></button>}>
        {split.label}
      </SectionTitle>
      {isRest(split) && !d.workout?.exercises.length ? (
        <p className="text-sm text-muted">Rest day. Hit your protein, drink your water, get some steps and sleep in. 😴</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {[...split.exercises, ...(d.workout?.exercises ?? []).filter((x) => !split.exercises.some((s) => s.id === x.id))].map((e) => {
            const log = d.workout?.exercises.find((x) => x.id === e.id);
            const sets = log?.sets.filter((s) => s.weight > 0 && s.reps > 0) ?? [];
            const max = sets.length ? Math.max(...sets.map((s) => s.weight)) : 0;
            const pr = max ? prFor(db, e.id, date) : null;
            return (
              <li key={e.id} className="flex items-center justify-between gap-2 rounded-2xl bg-panel px-3 py-2.5 text-sm">
                <span className="truncate">{exerciseInfo(log ?? e).name}</span>
                <span className="flex items-center gap-1.5 shrink-0 font-semibold tabular-nums">
                  {(pr?.weight || pr?.e1rm) && <span className="chip bg-orange text-ink py-0.5!"><Trophy size={11} />PR</span>}
                  {max ? `${max} kg` : <span className="text-muted font-normal">—</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
