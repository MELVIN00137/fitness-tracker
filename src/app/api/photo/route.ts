import { NextResponse } from "next/server";
import { loadPhoto, savePhoto } from "@/lib/storage";

export async function POST(req: Request) {
  const form = await req.formData();
  const file = form.get("file");
  const date = String(form.get("date") ?? "photo").replace(/[^0-9-]/g, "");
  if (!(file instanceof File) || !file.type.startsWith("image/")) {
    return NextResponse.json({ error: "Image required" }, { status: 400 });
  }
  if (file.size > 8 * 1024 * 1024) return NextResponse.json({ error: "Max 8 MB" }, { status: 400 });
  const ext = file.type.split("/")[1]?.replace("jpeg", "jpg") ?? "jpg";
  const pathname = await savePhoto(`${date}.${ext}`, file);
  return NextResponse.json({ pathname });
}

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams.get("p") ?? "";
  const res = await loadPhoto(p);
  return res ?? NextResponse.json({ error: "not found" }, { status: 404 });
}
