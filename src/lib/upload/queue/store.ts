// The upload queue on this device: IndexedDB `airsend-files-uploads` (Dexie). The "airsend-files-" prefix puts it in
// "Clear data on this device" (db/wipe-pending.ts). Holds UploadRecords only (see types.ts: never tokens or presigned
// URLs); the bytes are in OPFS (staging.ts).

import Dexie, { type EntityTable } from "dexie";
import type { UploadRecord } from "./types";

export const UPLOAD_QUEUE_DB = "airsend-files-uploads";

type QueueDb = Dexie & { uploads: EntityTable<UploadRecord, "id"> };

let db: QueueDb | null = null;

function open(): QueueDb | null {
  if (typeof indexedDB === "undefined") return null;
  if (!db) {
    db = new Dexie(UPLOAD_QUEUE_DB) as QueueDb;
    db.version(1).stores({ uploads: "id, accountEmail, updatedAt" });
  }
  return db;
}

export async function saveRecord(record: UploadRecord): Promise<void> {
  try {
    await open()?.uploads.put(record);
  } catch {
    // storage unavailable or full: the upload goes on, it just won't survive a reload
  }
}

export async function deleteRecord(id: string): Promise<void> {
  try {
    await open()?.uploads.delete(id);
  } catch {
    // ignore
  }
}

export async function loadRecords(): Promise<UploadRecord[]> {
  try {
    return (await open()?.uploads.toArray()) ?? [];
  } catch {
    return [];
  }
}

export async function clearRecords(): Promise<void> {
  try {
    await open()?.uploads.clear();
  } catch {
    // ignore
  }
}
