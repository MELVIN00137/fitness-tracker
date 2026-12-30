"use client";
import { useState } from "react";
import { Camera, Trash2, TrendingDown, TrendingUp } from "lucide-react";
import { useStore } from "./store";
import { PageHeader } from "./Header";
import { Num, SectionTitle } from "./ui";
import type { CheckIn } from "@/lib/types";
import { fmt } from "@/lib/dates";
import { currentWeight, targets } from "@/lib/nutrition";

export default function CheckinView() {
  const { db, start, maxDay, setCheckins, setProfile } = useStore();
  const existing = db.checkins.find((c) => c.date === maxDay);
  const [form, setForm] = useState<CheckIn>(existing ?? { date: maxDay, weight: 0 });
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState("");
  const prevW = currentWeight({ ...db, checkins: db.checkins.filter((c) => c.date < form.date) }, form.date);
  const before = targets(db.profile, prevW);
  const after = form.weight ? targets(db.profile, form.weight) : null;

  async function upload(file: File) {
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file); fd.append("date", form.date);
    const r = await fetch("/api/photo", { method: "POST", body: fd });
    setUploading(false);
    if (r.ok) { const { pathname } = await r.json(); setForm((f) => ({ ...f, photo: pathname })); }
    else setMsg("Photo upload failed");
  }

  function submit() {
    if (!form.weight) { setMsg("Enter your weight first"); return; }
    if (form.date < start) { setMsg("Check-ins start on your tracking start date."); return; }
    const others = db.checkins.filter((c) => c.date !== form.date);
    setCheckins([...others, form]);
    // The first weigh-in of the journey becomes the starting weight for "kg lost".
    const isFirst = !others.some((c) => c.date < form.date);
    if (isFirst && db.profile.startWeight !== form.weight) setProfile({ ...db.profile, startWeight: form.weight });
    setMsg(isFirst ? "First check-in saved ✓ This is now your starting weight." : "Check-in saved ✓ Your calorie, protein and water targets are updated.");
  }

  const list = [...db.checkins].reverse();
  return (
    <div>
      <PageHeader title="Weekly check-in" sub="Weigh in once a week — same day, morning, after the toilet, before food — for a clean trend." />
      <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
        <div className="card card-pad flex flex-col gap-4">
          <SectionTitle>New check-in</SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1"><span className="label">Date</span>
              <input type="date" className="field" value={form.date} min={start} max={maxDay} onChange={(e) => setForm({ ...(db.checkins.find((c) => c.date === e.target.value) ?? { date: e.target.value, weight: 0 }) })} /></label>
            <label className="flex flex-col gap-1"><span className="label">Body weight (kg) *</span>
              <Num className="field" step={0.1} value={form.weight} placeholder={prevW.toFixed(1)} onChange={(v) => setForm({ ...form, weight: v ?? 0 })} /></label>
            <label className="flex flex-col gap-1"><span className="label">Waist (cm)</span>
              <Num className="field" step={0.5} value={form.waist} onChange={(v) => setForm({ ...form, waist: v })} /></label>
            <label className="flex flex-col gap-1"><span className="label">Chest (cm)</span>
              <Num className="field" step={0.5} value={form.chest} onChange={(v) => setForm({ ...form, chest: v })} /></label>
            <label className="flex flex-col gap-1"><span className="label">Arms (cm)</span>
              <Num className="field" step={0.5} value={form.arms} onChange={(v) => setForm({ ...form, arms: v })} /></label>
            <label className="flex flex-col gap-1"><span className="label">Progress photo</span>
              <span className="field flex items-center gap-2 cursor-pointer"><Camera size={16} />{uploading ? "Uploading…" : form.photo ? "Replace photo" : "Add photo"}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} /></span></label>
          </div>
          {form.photo && <img src={`/api/photo?p=${encodeURIComponent(form.photo)}`} alt="Progress photo" className="h-48 w-fit rounded-2xl object-cover" />}
          <textarea className="field" rows={2} placeholder="Notes (how training felt, appetite, etc.)" value={form.note ?? ""} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          {after && (
            <div className="rounded-2xl bg-lime-soft p-4 text-sm grid grid-cols-3 gap-2">
              <p className="col-span-3 font-semibold">New daily targets at {form.weight} kg</p>
              <div><p className="label">Calories</p><b>{after.kcal}</b> <span className="text-muted text-xs">({after.kcal - before.kcal >= 0 ? "+" : ""}{after.kcal - before.kcal})</span></div>
              <div><p className="label">Protein</p><b>{after.protein} g</b></div>
              <div><p className="label">Water</p><b>{(after.waterRest / 1000).toFixed(1)}–{(after.waterTraining / 1000).toFixed(1)} L</b></div>
            </div>
          )}
          {msg && <p className="text-sm font-medium">{msg}</p>}
          <button onClick={submit} className="btn-dark self-start">Save check-in</button>
        </div>

        <div className="card card-pad">
          <SectionTitle>History</SectionTitle>
          {list.length === 0 && <p className="text-sm text-muted">No check-ins yet. Your starting weight is {db.profile.startWeight} kg.</p>}
          <ul className="flex flex-col gap-2">
            {list.map((c, i) => {
              const prev = list[i + 1];
              const diff = prev ? Math.round((c.weight - prev.weight) * 10) / 10 : null;
              return (
                <li key={c.date} className="flex items-center gap-3 rounded-2xl bg-panel p-3">
                  {c.photo ? <img src={`/api/photo?p=${encodeURIComponent(c.photo)}`} alt="" className="size-12 rounded-xl object-cover" /> : <span className="size-12 rounded-xl bg-line" />}
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold">{c.weight} kg {diff !== null && (
                      <span className={`ml-1 text-xs inline-flex items-center gap-0.5 ${diff <= 0 ? "text-green" : "text-orange"}`}>{diff <= 0 ? <TrendingDown size={12} /> : <TrendingUp size={12} />}{diff > 0 ? "+" : ""}{diff}</span>)}</p>
                    <p className="text-xs text-muted truncate">{fmt(c.date, { day: "numeric", month: "short", year: "numeric" })}{c.waist ? ` · waist ${c.waist}` : ""}{c.chest ? ` · chest ${c.chest}` : ""}{c.arms ? ` · arms ${c.arms}` : ""}</p>
                  </div>
                  <button aria-label="Edit" onClick={() => setForm(c)} className="btn-ghost py-1! text-xs!">Edit</button>
                  <button aria-label="Delete check-in" onClick={() => confirm("Delete this check-in?") && setCheckins(db.checkins.filter((x) => x.date !== c.date))} className="p-1.5 text-muted hover:text-red cursor-pointer"><Trash2 size={15} /></button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
