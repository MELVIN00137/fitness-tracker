"use client";
import { useState } from "react";
import { BarChart3, CalendarDays, Dumbbell, Home, LogOut, MessageCircle, Scale, Settings, Triangle } from "lucide-react";
import { DEFAULT_CHAT_URL } from "@/lib/config";
import { useStore } from "./store";
import HomeView from "./HomeView";
import WorkoutView from "./WorkoutView";
import ProgressView from "./ProgressView";
import HistoryView from "./HistoryView";
import CheckinView from "./CheckinView";
import SettingsView from "./SettingsView";

export type View = "home" | "workout" | "progress" | "history" | "checkin" | "settings";

const NAV: { key: View; label: string; Icon: typeof Home }[] = [
  { key: "home", label: "Dashboard", Icon: Home },
  { key: "workout", label: "Workout", Icon: Dumbbell },
  { key: "progress", label: "Progress", Icon: BarChart3 },
  { key: "checkin", label: "Weekly check-in", Icon: Scale },
  { key: "history", label: "History", Icon: CalendarDays },
  { key: "settings", label: "Settings", Icon: Settings },
];

export default function Shell() {
  const [view, setView] = useState<View>("home");
  const { save, db } = useStore();
  const chatUrl = db.profile.chatUrl || DEFAULT_CHAT_URL;
  const go = (v: View) => { setView(v); window.scrollTo({ top: 0 }); };

  return (
    <div className="min-h-screen p-0 lg:p-4">
      <div className="mx-auto max-w-[1500px] lg:flex lg:gap-4 lg:rounded-[36px] lg:bg-panel lg:p-3 min-h-[calc(100vh-2rem)]">
        {/* Sidebar (desktop) */}
        <aside className="hidden lg:flex w-[84px] shrink-0 flex-col items-center gap-3 rounded-[30px] bg-ink py-6 sticky top-7 self-start h-[calc(100vh-3.5rem)]">
          <div className="mb-6 text-lime"><Triangle size={30} strokeWidth={3} className="rotate-180" /></div>
          {NAV.map(({ key, label, Icon }) => (
            <button key={key} title={label} aria-label={label} onClick={() => go(key)}
              className={`grid size-12 place-items-center rounded-2xl transition cursor-pointer ${view === key ? "bg-lime text-ink" : "text-white/60 hover:text-white hover:bg-white/10"}`}>
              <Icon size={21} />
            </button>
          ))}
          {chatUrl && (
            <a href={chatUrl} target="_blank" rel="noopener noreferrer" title="Chat logger (text & voice)" aria-label="Open chat logger"
              className="grid size-12 place-items-center rounded-2xl text-white/60 hover:text-white hover:bg-white/10">
              <MessageCircle size={21} />
            </a>
          )}
          <div className="flex-1" />
          <SaveDot state={save} />
          <button title="Log out" aria-label="Log out" onClick={logout} className="grid size-12 place-items-center rounded-2xl text-white/60 hover:text-white hover:bg-white/10 cursor-pointer">
            <LogOut size={20} />
          </button>
        </aside>

        <main className="flex-1 min-w-0 px-4 pt-4 pb-28 lg:p-2 lg:pb-2">
          {view === "home" && <HomeView go={go} />}
          {view === "workout" && <WorkoutView />}
          {view === "progress" && <ProgressView />}
          {view === "history" && <HistoryView go={go} />}
          {view === "checkin" && <CheckinView />}
          {view === "settings" && <SettingsView />}
        </main>
      </div>

      {/* Bottom nav (mobile) */}
      <nav className="lg:hidden fixed bottom-3 inset-x-3 z-30 flex justify-around rounded-[26px] bg-ink px-2 py-2 shadow-xl">
        {NAV.map(({ key, label, Icon }) => (
          <button key={key} aria-label={label} onClick={() => go(key)}
            className={`grid size-11 place-items-center rounded-2xl cursor-pointer ${view === key ? "bg-lime text-ink" : "text-white/60"}`}>
            <Icon size={20} />
          </button>
        ))}
      </nav>
      <div className="lg:hidden fixed top-3 right-3 z-30"><SaveDot state={save} /></div>
      {chatUrl && (
        <a href={chatUrl} target="_blank" rel="noopener noreferrer" aria-label="Open chat logger"
          className="lg:hidden fixed bottom-[5.25rem] right-4 z-30 grid size-14 place-items-center rounded-full bg-lime text-ink shadow-xl">
          <MessageCircle size={24} />
        </a>
      )}
    </div>
  );
}

function SaveDot({ state }: { state: string }) {
  const map: Record<string, [string, string]> = {
    idle: ["bg-white/30", "Synced"], saved: ["bg-lime", "Saved"], saving: ["bg-orange animate-pulse", "Saving…"], error: ["bg-red", "Not saved — will retry"],
  };
  const [cls, label] = map[state] ?? map.idle;
  return <span title={label} aria-label={label} className={`block size-2.5 rounded-full ring-2 ring-ink/10 ${cls}`} />;
}

async function logout() {
  await fetch("/api/logout", { method: "POST" });
  window.location.href = "/login";
}
