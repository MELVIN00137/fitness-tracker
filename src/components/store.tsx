"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { CheckIn, DB, DayLog, DBPatch, Profile } from "@/lib/types";
import { emptyDay } from "@/lib/defaults";
import { currentWeight, targets, type Targets } from "@/lib/nutrition";
import { todayKey } from "@/lib/dates";

type SaveState = "idle" | "saving" | "saved" | "error";

type Ctx = {
  db: DB;
  date: string;
  setDate: (k: string) => void;
  today: string;
  /** First tracked day (profile.startDate). */
  start: string;
  /** Latest day that can be opened: today, or the start day while counting down to it. */
  maxDay: string;
  day: (k: string) => DayLog;
  updateDay: (k: string, fn: (d: DayLog) => DayLog) => void;
  setProfile: (p: Profile) => void;
  setCheckins: (c: CheckIn[]) => void;
  targetsFor: (k: string) => Targets;
  save: SaveState;
};

const StoreCtx = createContext<Ctx | null>(null);
export const useStore = () => {
  const c = useContext(StoreCtx);
  if (!c) throw new Error("no store");
  return c;
};

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<DB | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [today, setToday] = useState("");
  const [date, setDate] = useState("");
  const [save, setSave] = useState<SaveState>("idle");
  const pending = useRef<DBPatch>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(async () => {
    const patch = pending.current;
    pending.current = {};
    if (!patch.days && !patch.profile && !patch.checkins) return;
    setSave("saving");
    try {
      const r = await fetch("/api/data", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(patch), keepalive: true });
      if (r.status === 401) { window.location.assign("/login"); return; }
      if (!r.ok) throw new Error(String(r.status));
      setSave("saved");
    } catch {
      // put it back so the next change retries it
      pending.current = {
        ...patch, ...pending.current,
        days: { ...(patch.days ?? {}), ...(pending.current.days ?? {}) },
      };
      setSave("error");
    }
  }, []);

  const schedule = useCallback(() => {
    setSave("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { timer.current = null; void flush(); }, 700);
  }, [flush]);

  // Pull fresh data when the tab comes back (entries may have arrived from the chat logger).
  const refresh = useCallback(async () => {
    const idle = !timer.current && !pending.current.days && !pending.current.profile && !pending.current.checkins;
    if (!idle) return;
    try {
      const r = await fetch("/api/data", { cache: "no-store" });
      if (!r.ok) return;
      const data = (await r.json()) as DB;
      const stillIdle = !pending.current.days && !pending.current.profile && !pending.current.checkins;
      if (stillIdle) setDb(data);
    } catch { /* offline: keep what we have */ }
  }, []);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void flush();
      else void refresh();
    };
    document.addEventListener("visibilitychange", onHide);
    // roll the "today" key over at midnight
    const iv = setInterval(() => setToday(todayKey()), 60_000);
    window.addEventListener("focus", refresh);
    return () => { document.removeEventListener("visibilitychange", onHide); window.removeEventListener("focus", refresh); clearInterval(iv); };
  }, [flush, refresh]);

  const day = useCallback((k: string) => db?.days[k] ?? emptyDay(k), [db]);

  const updateDay = useCallback((k: string, fn: (d: DayLog) => DayLog) => {
    setDb((prev) => {
      if (!prev) return prev;
      const next = fn(prev.days[k] ?? emptyDay(k));
      pending.current.days = { ...(pending.current.days ?? {}), [k]: next };
      return { ...prev, days: { ...prev.days, [k]: next } };
    });
    schedule();
  }, [schedule]);

  const setProfile = useCallback((p: Profile) => {
    setDb((prev) => (prev ? { ...prev, profile: p } : prev));
    pending.current.profile = p;
    schedule();
  }, [schedule]);

  const setCheckins = useCallback((c: CheckIn[]) => {
    const sorted = [...c].sort((a, b) => a.date.localeCompare(b.date));
    setDb((prev) => (prev ? { ...prev, checkins: sorted } : prev));
    pending.current.checkins = sorted;
    schedule();
  }, [schedule]);

  const targetsFor = useCallback((k: string) => (db ? targets(db.profile, currentWeight(db, k)) : ({} as Targets)), [db]);

  useEffect(() => {
    fetch("/api/data", { cache: "no-store" })
      .then((r) => {
        if (r.status === 401) { window.location.assign("/login"); throw new Error("unauthorized"); }
        if (!r.ok) throw new Error(String(r.status));
        return r.json() as Promise<DB>;
      })
      .then((data) => { const t = todayKey(); const s = data.profile.startDate; setToday(t); setDate(t > s ? t : s); setDb(data); })
      .catch(() => setLoadError(true));
  }, []);

  const value = useMemo<Ctx | null>(
    () => {
      if (!db) return null;
      const start = db.profile.startDate;
      return { db, date, setDate, today, start, maxDay: today > start ? today : start, day, updateDay, setProfile, setCheckins, targetsFor, save };
    },
    [db, date, today, day, updateDay, setProfile, setCheckins, targetsFor, save],
  );
  if (!db || !date) {
    return <div className="min-h-screen grid place-items-center text-muted text-sm">{loadError ? "Couldn't load your data — refresh to try again." : "Loading your dashboard…"}</div>;
  }
  return <StoreCtx.Provider value={value as Ctx}>{children}</StoreCtx.Provider>;
}
