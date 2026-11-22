"use client";
import { useState } from "react";
import { Dumbbell } from "lucide-react";

export default function Login() {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const r = await fetch("/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: pw }) });
    if (r.ok) window.location.href = "/";
    else { setErr("Wrong password"); setBusy(false); }
  }
  return (
    <main className="min-h-screen grid place-items-center p-4">
      <form onSubmit={submit} className="card w-full max-w-sm p-8 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <span className="grid place-items-center size-11 rounded-2xl bg-lime text-ink"><Dumbbell size={22} /></span>
          <div>
            <h1 className="text-xl font-bold">FitTrack</h1>
            <p className="text-sm text-muted">Enter your password to continue</p>
          </div>
        </div>
        <input type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Password" className="field" />
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button disabled={busy} className="btn-dark">{busy ? "Checking…" : "Log in"}</button>
      </form>
    </main>
  );
}
