"use client";
import { useStore } from "./store";
import { PageHeader } from "./Header";
import { Num, SectionTitle } from "./ui";
import { ACTIVITY, GOALS, currentWeight } from "@/lib/nutrition";
import type { Goal, Profile } from "@/lib/types";

export default function SettingsView() {
  const { db, today, setProfile, targetsFor } = useStore();
  const p = db.profile;
  const t = targetsFor(today);
  const w = currentWeight(db, today);
  const set = (patch: Partial<Profile>) => setProfile({ ...p, ...patch });
  return (
    <div>
      <PageHeader title="Settings" sub="Your profile drives every target in the app" />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card card-pad grid grid-cols-2 gap-3 content-start">
          <SectionTitle>Profile</SectionTitle><span />
          <label className="flex flex-col gap-1 col-span-2"><span className="label">Name (for the greeting)</span>
            <input className="field" value={p.name} onChange={(e) => set({ name: e.target.value })} /></label>
          <label className="flex flex-col gap-1"><span className="label">Sex</span>
            <select className="field" value={p.sex} onChange={(e) => set({ sex: e.target.value as Profile["sex"] })}><option value="male">Male</option><option value="female">Female</option></select></label>
          <label className="flex flex-col gap-1"><span className="label">Age</span><Num className="field" value={p.age} onChange={(v) => v && set({ age: v })} /></label>
          <label className="flex flex-col gap-1"><span className="label">Height (cm)</span><Num className="field" value={p.heightCm} onChange={(v) => v && set({ heightCm: v })} /></label>
          <label className="flex flex-col gap-1"><span className="label">Starting weight (kg)</span><Num className="field" step={0.1} value={p.startWeight} onChange={(v) => v && set({ startWeight: v })} /></label>
          <label className="flex flex-col gap-1"><span className="label">Goal weight (kg)</span><Num className="field" step={0.1} value={p.targetWeight} onChange={(v) => v && set({ targetWeight: v })} /></label>
          <label className="flex flex-col gap-1 col-span-2"><span className="label">Chat logger link (claude.ai)</span>
            <input className="field" placeholder="https://claude.ai/artifact/…" value={p.chatUrl ?? ""} onChange={(e) => set({ chatUrl: e.target.value.trim() || undefined })} /></label>
          <label className="flex flex-col gap-1"><span className="label">Activity level</span>
            <select className="field" value={p.activity} onChange={(e) => set({ activity: Number(e.target.value) })}>{ACTIVITY.map((a) => <option key={a.v} value={a.v}>{a.label}</option>)}</select></label>
          <label className="flex flex-col gap-1 col-span-2"><span className="label">Goal</span>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(GOALS) as Goal[]).map((g) => (
                <button key={g} onClick={() => set({ goal: g })} className={`rounded-2xl p-3 text-left text-sm cursor-pointer ${p.goal === g ? "bg-ink text-white" : "bg-panel hover:bg-line"}`}>
                  <b>{GOALS[g].label}</b><br /><span className="text-xs opacity-70">{GOALS[g].offset > 0 ? "+" : ""}{GOALS[g].offset} kcal · {GOALS[g].desc}</span>
                </button>
              ))}
            </div></label>
        </div>

        <div className="card card-pad">
          <SectionTitle>Your targets (at {w.toFixed(1)} kg)</SectionTitle>
          <ul className="text-sm flex flex-col divide-y divide-line">
            <Row k="BMR (Mifflin-St Jeor)" v={`${t.bmr} kcal`} d="Calories your body burns at complete rest." />
            <Row k="Maintenance (TDEE)" v={`${t.tdee} kcal`} d={`BMR × ${p.activity} activity factor.`} />
            <Row k="Daily calorie target" v={`${t.kcal} kcal`} d={`${GOALS[p.goal].label}: ${GOALS[p.goal].offset} kcal vs maintenance.`} />
            <Row k="Protein" v={`${t.protein} g`} d={`${GOALS[p.goal].proteinPerKg} g per kg — protects muscle in a deficit.`} />
            <Row k="Fat" v={`${t.fat} g`} d="0.8 g per kg for hormones." />
            <Row k="Carbs" v={`${t.carbs} g`} d="The rest of your calories, fuels training." />
            <Row k="Water" v={`${(t.waterRest / 1000).toFixed(1)} L rest · ${(t.waterTraining / 1000).toFixed(1)} L training`} d="35 ml per kg, +600 ml on training days." />
          </ul>
          <div className="mt-4 rounded-2xl bg-panel p-4 text-xs text-muted leading-relaxed">
            <b className="text-ink">How the deficit label works:</b> each day&apos;s intake is compared to maintenance.
            0–150 kcal under = maintenance · 150–350 = mild · 350–650 = moderate (best for keeping muscle) · 650–1000 = strong · 1000+ = very aggressive. Targets recalculate automatically whenever you log a new weekly weigh-in.
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ k, v, d }: { k: string; v: string; d: string }) {
  return (
    <li className="py-3 flex items-start justify-between gap-3">
      <div><p className="font-medium">{k}</p><p className="text-xs text-muted">{d}</p></div>
      <b className="text-right shrink-0">{v}</b>
    </li>
  );
}
