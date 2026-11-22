import { NextResponse } from "next/server";
import { applyPatch, readDB } from "@/lib/storage";
import type { DBPatch } from "@/lib/types";

export async function GET() {
  return NextResponse.json(await readDB(), { headers: { "cache-control": "no-store" } });
}

export async function PATCH(req: Request) {
  const patch = (await req.json()) as DBPatch;
  const db = await applyPatch(patch);
  return NextResponse.json({ ok: true, days: Object.keys(db.days).length });
}
