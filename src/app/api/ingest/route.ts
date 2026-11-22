import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "crypto";
import { mutate, readDB } from "@/lib/storage";
import { applyIngest, daySummary, undoIngest, validateIngest } from "@/lib/ingest";

/**
 * Chat logger endpoint. The claude.ai chat page cannot reach this site directly, so it calls it
 * through the viewer's Vercel connector, which only issues GET requests. Every operation is
 * therefore available as GET (token + payload in the query string) as well as POST.
 *
 *   GET ?ping=1
 *   GET ?t=TOKEN&op=summary&date=YYYY-MM-DD
 *   GET ?t=TOKEN&op=add&p=BASE64URL(JSON payload)
 *   GET ?t=TOKEN&op=undo&id=INGEST_ID
 */

const HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "authorization, content-type",
  "access-control-max-age": "86400",
  "cache-control": "no-store",
};
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: HEADERS });
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function tokenOk(given: string | null): boolean {
  const expected = process.env.INGEST_TOKEN;
  if (!expected) return !process.env.APP_PASSWORD; // local dev without any auth configured
  if (!given) return false;
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

async function handle(op: string, params: { date?: string | null; payload?: unknown; id?: string | null }) {
  if (op === "summary") {
    const date = params.date ?? "";
    if (!DATE.test(date)) return json({ error: "date must be YYYY-MM-DD" }, 400);
    return json({ ok: true, summary: daySummary(await readDB(), date) });
  }
  if (op === "add") {
    let payload;
    try {
      payload = validateIngest(params.payload);
    } catch (e) {
      return json({ error: `invalid payload: ${(e as Error).message}` }, 400);
    }
    const { db, result } = await mutate((db) => applyIngest(db, payload));
    const dates = [...new Set([...payload.food, ...payload.workouts, ...payload.water].map((x) => x.date))];
    return json({ ok: true, ...result, summaries: dates.map((d) => daySummary(db, d)) });
  }
  if (op === "undo") {
    const id = params.id ?? "";
    if (!id) return json({ error: "id required" }, 400);
    const { result } = await mutate((db) => undoIngest(db, id));
    return json({ ok: result.ok, lines: result.lines }, result.ok ? 200 : 404);
  }
  return json({ error: "unknown op" }, 400);
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: HEADERS });
}

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  if (q.has("ping")) return json({ ok: true, app: "fittrack", at: new Date().toISOString() });
  if (!tokenOk(q.get("t"))) return json({ error: "unauthorized" }, 401);
  let payload: unknown;
  if (q.get("p")) {
    try {
      payload = JSON.parse(Buffer.from(q.get("p")!, "base64url").toString("utf8"));
    } catch {
      return json({ error: "p is not base64url JSON" }, 400);
    }
  }
  return handle(q.get("op") ?? "", { date: q.get("date"), payload, id: q.get("id") });
}

export async function POST(req: Request) {
  const auth = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  if (!tokenOk(auth)) return json({ error: "unauthorized" }, 401);
  const body = (await req.json().catch(() => ({}))) as { op?: string; date?: string; payload?: unknown; id?: string };
  return handle(body.op ?? "", { date: body.date, payload: body.payload, id: body.id });
}
