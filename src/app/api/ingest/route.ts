import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "crypto";
import { mutate, readDB } from "@/lib/storage";
import { IngestRejected, applyIngest, daySummary, undoIngest, validateIngest } from "@/lib/ingest";

/**
 * Chat logger endpoint. The claude.ai chat page cannot reach this site directly, so it calls it
 * through the viewer's Vercel connector, which only issues GET requests and swallows non-2xx
 * bodies. Every operation is therefore available as GET (token + payload in the query string,
 * always HTTP 200 with the real status in the body) as well as POST (real HTTP status codes).
 *
 *   GET ?ping=1
 *   GET ?t=TOKEN&op=summary&date=YYYY-MM-DD
 *   GET ?t=TOKEN&op=add&p=BASE64URL(JSON payload)
 *   GET ?t=TOKEN&op=undo&id=INGEST_ID
 *   GET ?t=TOKEN&op=steps&date=YYYY-MM-DD&n=STEPS   (from an iPhone Shortcut reading Apple Health)
 */

const HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "authorization, content-type",
  "access-control-max-age": "86400",
  "cache-control": "no-store",
};
const DATE = /^\d{4}-\d{2}-\d{2}$/;

type Reply = (body: Record<string, unknown>, status?: number) => NextResponse;
const replier = (viaConnector: boolean): Reply => (body, status = 200) =>
  NextResponse.json({ status, ...body }, { status: viaConnector ? 200 : status, headers: HEADERS });

function tokenOk(given: string | null): boolean {
  const expected = process.env.INGEST_TOKEN;
  if (!expected) return !process.env.APP_PASSWORD; // local dev without any auth configured
  if (!given) return false;
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

async function handle(reply: Reply, op: string, params: { date?: string | null; payload?: unknown; id?: string | null; n?: string | number | null }) {
  if (op === "summary") {
    const date = params.date ?? "";
    if (!DATE.test(date)) return reply({ error: "date must be YYYY-MM-DD" }, 400);
    return reply({ ok: true, summary: daySummary(await readDB(), date) });
  }
  if (op === "add") {
    let payload;
    try {
      payload = validateIngest(params.payload);
    } catch (e) {
      return reply({ error: `invalid payload: ${(e as Error).message}` }, 400);
    }
    let db, result;
    try {
      ({ db, result } = await mutate((db) => applyIngest(db, payload)));
    } catch (e) {
      if (e instanceof IngestRejected) return reply({ error: e.message }, 422);
      throw e;
    }
    const dates = [...new Set([...payload.food, ...payload.workouts, ...payload.water].map((x) => x.date))];
    return reply({ ok: true, ...result, summaries: dates.map((d) => daySummary(db, d)) });
  }
  if (op === "undo") {
    const id = params.id ?? "";
    if (!id) return reply({ error: "id required" }, 400);
    const { result } = await mutate((db) => undoIngest(db, id));
    return result.ok ? reply({ ok: true, lines: result.lines }) : reply({ error: "nothing to undo" }, 404);
  }
  if (op === "steps") {
    // Sent by an iPhone Shortcut that reads today's step count from Apple Health. It replaces the
    // day's count (the Shortcut always sends the running total), it does not add to it.
    const date = params.date ?? "";
    const n = Math.round(Number(params.n));
    if (!DATE.test(date)) return reply({ error: "date must be YYYY-MM-DD" }, 400);
    if (!Number.isFinite(n) || n < 0 || n > 200000) return reply({ error: "n must be a step count from 0 to 200000" }, 400);
    const { result } = await mutate((db) => {
      if (date < db.profile.startDate) return { ok: false as const, start: db.profile.startDate };
      const day = (db.days[date] ??= { date, meals: {}, waterMl: 0 });
      day.steps = n;
      return { ok: true as const };
    });
    if (!result.ok) return reply({ error: `Tracking starts ${result.start}, so no steps are saved for ${date}.` }, 422);
    return reply({ ok: true, date, steps: n });
  }
  return reply({ error: "unknown op" }, 400);
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: HEADERS });
}

export async function GET(req: Request) {
  const reply = replier(true);
  const q = new URL(req.url).searchParams;
  if (q.has("ping")) return reply({ ok: true, app: "fittrack", at: new Date().toISOString() });
  if (!tokenOk(q.get("t"))) return reply({ error: "unauthorized" }, 401);
  let payload: unknown;
  if (q.get("p")) {
    try {
      payload = JSON.parse(Buffer.from(q.get("p")!, "base64url").toString("utf8"));
    } catch {
      return reply({ error: "p is not base64url JSON" }, 400);
    }
  }
  return handle(reply, q.get("op") ?? "", { date: q.get("date"), payload, id: q.get("id"), n: q.get("n") });
}

export async function POST(req: Request) {
  const reply = replier(false);
  const auth = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  if (!tokenOk(auth)) return reply({ error: "unauthorized" }, 401);
  const body = (await req.json().catch(() => ({}))) as { op?: string; date?: string; payload?: unknown; id?: string; n?: number };
  return handle(reply, body.op ?? "", { date: body.date, payload: body.payload, id: body.id, n: body.n });
}
