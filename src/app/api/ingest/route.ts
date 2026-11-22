import { NextResponse } from "next/server";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "authorization, content-type",
  "access-control-max-age": "86400",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  if (url.searchParams.has("ping")) {
    return NextResponse.json({ ok: true, app: "fittrack", at: new Date().toISOString() }, { headers: CORS });
  }
  return NextResponse.json({ error: "not implemented" }, { status: 400, headers: CORS });
}
