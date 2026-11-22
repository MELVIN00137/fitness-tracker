"use client";
import { useMemo } from "react";
import { History, Plus, Trash2, Trophy, Timer } from "lucide-react";
import { useStore } from "./store";
import { DateNav, PageHeader } from "./Header";
import { Num } from "./ui";
import { EXERCISES, SCHEME, SPLIT, exerciseInfo, isRest, splitByKey, splitForDate } from "@/lib/plan";
import { e1rm, exerciseHistory, prFor, dayVolume } from "@/lib/nutrition";
import type { ExerciseLog, WorkoutLog } from "@/lib/types";
import { fmt } from "@/lib/dates";

const blankSets = () => [{ reps: 0, weight: 0 }, { reps: 0, weight: 0 }, { reps: 0, weight: 0 }];

export default function WorkoutView() {
  const { db, date, day, updateDay } = useStore();
  const d = day(date);
  const dayKey = d.workout?.dayKey ?? splitForDate(date).key;
  const split = splitByKey(dayKey);

  // The exercises shown = split exercises + any extras already logged
  const workout: WorkoutLog = useMemo(() => {
    const logged = d.workout?.exercises ?? [];
    const fromSplit = split.exercises.map((e) => logged.find((l) => l.id === e.id) ?? { id: e.id, variant: e.variant, sets: blankSets() });
    const extras = logged.filter((l) => !split.exercises.some((e) => e.id === l.id));
    return { dayKey, exercises: [...fromSplit, ...extras], cardioMin: d.workout?.cardioMin };
  }, [d.workout, split, dayKey]);

  const save = (w: WorkoutLog) => updateDay(date, (x) => ({ ...x, workout: w }));
  const setEx = (i: number, ex: ExerciseLog) => save({ ...workout, exercises: workout.exercises.map((e, j) => (j === i ? ex : e)) });
  const changeDay = (key: string) => save({ dayKey: key, exercises: (d.workout?.exercises ?? []).filter((e) => e.sets.some((s) => s.weight || s.reps)), cardioMin: d.workout?.cardioMin });
  const vol = dayVolume({ ...d, workout });

  return (
    <div>
      <PageHeader title="Workout log" sub={SCHEME} right={<DateNav />} />
      <div className="card card-pad mb-4 flex flex-col gap-3">
        <p className="label">Split day</p>
        <div className="flex flex-wrap gap-2">
          {SPLIT.map((s) => (
            <button key={s.key} onClick={() => changeDay(s.key)} className={`rounded-full px-4 py-2 text-sm font-semibold cursor-pointer ${s.key === dayKey ? "bg-ink text-white" : "bg-panel hover:bg-line"}`}>
              {s.label.replace(/Day \d – /, "")}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <span className="chip bg-lime-soft">Volume today: {vol.toLocaleString()} kg</span>
          <label className="flex items-center gap-2"><Timer size={16} className="text-muted" /> Cardio
            <span className="w-24"><Num value={workout.cardioMin} placeholder="min" onChange={(v) => save({ ...workout, cardioMin: v })} ariaLabel="Cardio minutes" /></span> min
          </label>
        </div>
      </div>

      {isRest(split) && workout.exercises.length === 0 ? (
        <div className="card card-pad text-center text-muted">Rest day 🛌 — pick a different split day above if you trained today, or add cardio minutes.</div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {workout.exercises.map((ex, i) => (
            <ExerciseCard key={ex.id} ex={ex} date={date} db={db} onChange={(e) => setEx(i, e)}
              onRemove={split.exercises.some((s) => s.id === ex.id) ? undefined : () => save({ ...workout, exercises: workout.exercises.filter((_, j) => j !== i) })} />
          ))}
        </div>
      )}

      <div className="card card-pad mt-4 flex flex-wrap items-center gap-3">
        <Plus size={18} />
        <span className="text-sm font-semibold">Add another exercise</span>
        <select className="field max-w-xs" value="" onChange={(e) => {
          const id = e.target.value; if (!id || workout.exercises.some((x) => x.id === id)) return;
          save({ ...workout, exercises: [...workout.exercises, { id, sets: blankSets() }] });
        }}>
          <option value="">Choose…</option>
          {Object.values(EXERCISES).filter((e) => !workout.exercises.some((x) => x.id === e.id)).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
      </div>
    </div>
  );
}

function ExerciseCard({ ex, date, db, onChange, onRemove }: {
  ex: ExerciseLog; date: string; db: ReturnType<typeof useStore>["db"]; onChange: (e: ExerciseLog) => void; onRemove?: () => void;
}) {
  const info = exerciseInfo(ex);
  const hist = exerciseHistory(db, ex.id);
  const prev = [...hist].reverse().find((h) => h.date < date);
  const prevSets = prev ? db.days[prev.date]?.workout?.exercises.find((e) => e.id === ex.id)?.sets : undefined;
  const best = hist.filter((h) => h.date !== date);
  const bestWeight = best.length ? Math.max(...best.map((h) => h.maxWeight)) : 0;
  const valid = ex.sets.filter((s) => s.weight > 0 && s.reps > 0);
  const max = valid.length ? Math.max(...valid.map((s) => s.weight)) : 0;
  const top1rm = valid.length ? Math.max(...valid.map((s) => e1rm(s.weight, s.reps))) : 0;
  const pr = prFor(db, ex.id, date);
  const setSet = (i: number, f: "reps" | "weight", v: number | undefined) =>
    onChange({ ...ex, sets: ex.sets.map((s, j) => (j === i ? { ...s, [f]: v ?? 0 } : s)) });

  return (
    <div className="card card-pad">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="label">{info.muscle}</p>
          <h3 className="font-bold leading-tight">{info.name}</h3>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {ex.sets.some((s) => s.sid) && <span className="chip bg-lime-soft text-ink" title="Logged from chat">chat</span>}
          {(pr.weight || pr.e1rm) && <span className="chip bg-orange text-ink"><Trophy size={12} />{pr.weight ? "Weight PR" : "1RM PR"}</span>}
          {onRemove && <button aria-label="Remove exercise" onClick={onRemove} className="p-1.5 rounded-full hover:bg-panel text-muted cursor-pointer"><Trash2 size={15} /></button>}
        </div>
      </div>
      {info.variants && (
        <div className="flex flex-wrap gap-1.5 mt-3">
          {info.variants.map((v) => (
            <button key={v} onClick={() => onChange({ ...ex, variant: v })}
              className={`rounded-full px-3 py-1 text-xs font-medium cursor-pointer ${ex.variant === v ? "bg-lime" : "bg-panel hover:bg-line"}`}>{v}</button>
          ))}
        </div>
      )}
      <div className="mt-3 grid grid-cols-[2rem_1fr_1fr_5.5rem] gap-2 items-center text-sm">
        <span className="label">Set</span><span className="label">Weight (kg)</span><span className="label">Reps</span><span className="label text-right">Last time</span>
        {ex.sets.map((s, i) => (
          <SetRow key={i} i={i} s={s} prev={prevSets?.[i]} onChange={setSet} />
        ))}
      </div>
      <div className="flex items-center justify-between mt-3 gap-2">
        <div className="flex gap-1.5">
          <button onClick={() => onChange({ ...ex, sets: [...ex.sets, { reps: 0, weight: ex.sets.at(-1)?.weight ?? 0 }] })} className="btn-ghost py-1.5! text-xs!">+ Set</button>
          {ex.sets.length > 1 && <button onClick={() => onChange({ ...ex, sets: ex.sets.slice(0, -1) })} className="btn-ghost py-1.5! text-xs!">− Set</button>}
        </div>
        <div className="text-right text-xs text-muted">
          <p>Today&apos;s max <b className="text-ink text-sm">{max ? `${max} kg` : "–"}</b> · e1RM <b className="text-ink">{top1rm ? `${top1rm.toFixed(1)}` : "–"}</b></p>
          <p className="flex items-center justify-end gap-1"><History size={11} />{prev ? `${fmt(prev.date, { day: "numeric", month: "short" })}: ${prev.maxWeight} kg × ${prev.topReps}` : "No history yet"} · best {bestWeight || "–"} kg</p>
        </div>
      </div>
    </div>
  );
}

function SetRow({ i, s, prev, onChange }: { i: number; s: { reps: number; weight: number }; prev?: { reps: number; weight: number }; onChange: (i: number, f: "reps" | "weight", v: number | undefined) => void }) {
  return (
    <>
      <span className="grid size-7 place-items-center rounded-full bg-panel text-xs font-bold">{i + 1}</span>
      <Num value={s.weight} step={0.5} placeholder={prev?.weight ? String(prev.weight) : "kg"} onChange={(v) => onChange(i, "weight", v)} ariaLabel={`Set ${i + 1} weight`} />
      <Num value={s.reps} placeholder={prev?.reps ? String(prev.reps) : "8–12"} onChange={(v) => onChange(i, "reps", v)} ariaLabel={`Set ${i + 1} reps`} />
      <span className="text-right text-xs text-muted tabular-nums">{prev && (prev.weight || prev.reps) ? `${prev.weight}×${prev.reps}` : "—"}</span>
    </>
  );
}
