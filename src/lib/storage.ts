import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { del, get, list, put } from "@vercel/blob";
import type { DB, DBPatch } from "./types";
import { TRACKING_START, defaultDB } from "./defaults";

// Season 2027: the tracker restarts on TRACKING_START with an empty log.
const KEY = "fitness/db-2027.json";
const OLD_KEY = "fitness/db.json";
const PHOTO_PREFIX = "fitness/photos-2027/";
const OLD_PHOTO_PREFIX = "fitness/photos/";
const LOCAL_DIR = path.join(process.cwd(), ".data");
const LOCAL_FILE = "db-2027.json";
const OLD_LOCAL_FILE = "db.json";
export const blobEnabled = () => !!process.env.BLOB_READ_WRITE_TOKEN;

async function streamToText(s: ReadableStream<Uint8Array>) {
  return await new Response(s).text();
}

/** Fresh log for the new season, keeping only the user's settings from the old one. */
export function freshFrom(old: DB | null): DB {
  const db = defaultDB();
  if (old?.profile) {
    const { name, sex, age, heightCm, activity, goal, targetWeight, chatUrl } = old.profile;
    db.profile = { ...db.profile, name, sex, age, heightCm, activity, goal, targetWeight, ...(chatUrl ? { chatUrl } : {}) };
  }
  db.profile.startDate = TRACKING_START;
  return db;
}

async function readBlobJSON(key: string): Promise<DB | null> {
  const r = await get(key, { access: "private", useCache: false });
  if (!r || r.statusCode !== 200) return null;
  return JSON.parse(await streamToText(r.stream)) as DB;
}

/** One-time reset: start the new season and permanently delete everything logged before it. */
async function migrateBlob(): Promise<DB> {
  const old = await readBlobJSON(OLD_KEY).catch(() => null);
  const db = freshFrom(old);
  await writeDB(db);
  const doomed: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: OLD_PHOTO_PREFIX, cursor, limit: 1000 });
    doomed.push(...page.blobs.map((b) => b.url));
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  if (old) doomed.push(OLD_KEY);
  if (doomed.length) await del(doomed);
  return db;
}

let migration: Promise<DB> | null = null;

export async function readDB(): Promise<DB> {
  if (blobEnabled()) {
    const db = await readBlobJSON(KEY);
    if (db) return db;
    migration ??= migrateBlob().finally(() => { migration = null; });
    return migration;
  }
  try {
    return JSON.parse(await fs.readFile(path.join(LOCAL_DIR, LOCAL_FILE), "utf8")) as DB;
  } catch {
    let old: DB | null = null;
    try { old = JSON.parse(await fs.readFile(path.join(LOCAL_DIR, OLD_LOCAL_FILE), "utf8")) as DB; } catch {}
    const db = freshFrom(old);
    await writeDB(db);
    await fs.rm(path.join(LOCAL_DIR, OLD_LOCAL_FILE), { force: true });
    await fs.rm(path.join(LOCAL_DIR, "photos"), { recursive: true, force: true });
    return db;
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
  await fs.writeFile(path.join(LOCAL_DIR, LOCAL_FILE), body);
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
  const pathname = `${PHOTO_PREFIX}${name}`;
  if (blobEnabled()) {
    const r = await put(pathname, file, { access: "private", addRandomSuffix: true, contentType: file.type });
    return r.pathname;
  }
  const dir = path.join(LOCAL_DIR, "photos-2027");
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  return pathname;
}

export async function loadPhoto(pathname: string): Promise<Response | null> {
  if (!pathname.startsWith(PHOTO_PREFIX)) return null;
  if (blobEnabled()) {
    const r = await get(pathname, { access: "private" });
    if (!r || r.statusCode !== 200) return null;
    return new Response(r.stream, { headers: { "content-type": r.blob.contentType, "cache-control": "private, max-age=86400" } });
  }
  try {
    const buf = await fs.readFile(path.join(LOCAL_DIR, "photos-2027", path.basename(pathname)));
    return new Response(buf, { headers: { "content-type": "image/jpeg" } });
  } catch {
    return null;
  }
}
