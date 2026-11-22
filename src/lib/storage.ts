import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { get, put } from "@vercel/blob";
import type { DB, DBPatch } from "./types";
import { defaultDB } from "./defaults";

const KEY = "fitness/db.json";
const LOCAL_DIR = path.join(process.cwd(), ".data");
export const blobEnabled = () => !!process.env.BLOB_READ_WRITE_TOKEN;

async function streamToText(s: ReadableStream<Uint8Array>) {
  return await new Response(s).text();
}

export async function readDB(): Promise<DB> {
  if (blobEnabled()) {
    const r = await get(KEY, { access: "private", useCache: false });
    if (!r || r.statusCode !== 200) return defaultDB();
    return JSON.parse(await streamToText(r.stream)) as DB;
  }
  try {
    return JSON.parse(await fs.readFile(path.join(LOCAL_DIR, "db.json"), "utf8")) as DB;
  } catch {
    return defaultDB();
  }
}

export async function writeDB(db: DB): Promise<void> {
  const body = JSON.stringify(db);
  if (blobEnabled()) {
    await put(KEY, body, {
      access: "private",
      allowOverwrite: true,
      addRandomSuffix: false,
      contentType: "application/json",
      cacheControlMaxAge: 60,
    });
    return;
  }
  await fs.mkdir(LOCAL_DIR, { recursive: true });
  await fs.writeFile(path.join(LOCAL_DIR, "db.json"), body);
}

// Serialise read-modify-write cycles within one server instance.
let chain: Promise<unknown> = Promise.resolve();
export function mutate<T>(fn: (db: DB) => T): Promise<{ db: DB; result: T }> {
  const run = async () => {
    const db = await readDB();
    const result = fn(db);
    await writeDB(db);
    return { db, result };
  };
  const p = chain.then(run, run);
  chain = p.catch(() => {});
  return p;
}

export async function applyPatch(patch: DBPatch): Promise<DB> {
  const { db } = await mutate((db) => {
    if (patch.profile) db.profile = patch.profile;
    if (patch.checkins) db.checkins = patch.checkins;
    if (patch.days) {
      for (const [k, v] of Object.entries(patch.days)) {
        if (v === null) delete db.days[k];
        else db.days[k] = v;
      }
    }
  });
  return db;
}

export async function savePhoto(name: string, file: File): Promise<string> {
  const pathname = `fitness/photos/${name}`;
  if (blobEnabled()) {
    const r = await put(pathname, file, { access: "private", addRandomSuffix: true, contentType: file.type });
    return r.pathname;
  }
  const dir = path.join(LOCAL_DIR, "photos");
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  return pathname;
}

export async function loadPhoto(pathname: string): Promise<Response | null> {
  if (!pathname.startsWith("fitness/photos/")) return null;
  if (blobEnabled()) {
    const r = await get(pathname, { access: "private" });
    if (!r || r.statusCode !== 200) return null;
    return new Response(r.stream, { headers: { "content-type": r.blob.contentType, "cache-control": "private, max-age=86400" } });
  }
  try {
    const buf = await fs.readFile(path.join(LOCAL_DIR, "photos", path.basename(pathname)));
    return new Response(buf, { headers: { "content-type": "image/jpeg" } });
  } catch {
    return null;
  }
}
