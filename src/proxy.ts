import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, isAuthed } from "@/lib/auth";

export async function proxy(req: NextRequest) {
  if (await isAuthed(req.cookies.get(COOKIE)?.value)) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/login", req.url));
}

export const config = {
  matcher: ["/((?!login|api/login|api/ingest|api/widget|_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest).*)"],
};
