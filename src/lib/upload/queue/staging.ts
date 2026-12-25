// ============================================================================
// A copy of each queued file's bytes in the origin private file system (OPFS), under a random id, so an upload can
// continue after the page is refreshed or closed: a File picked in an <input> can't be reopened by a new page.
//
// Bounded: at most STAGING_CAP_BYTES for all staged files together, and never more than half of what the browser says
// is free (navigator.storage.estimate()). A file that doesn't fit (or a browser without writable OPFS files) uploads
// without refresh-resume, and the panel says so. Copies go when their upload completes or is discarded, and with
// "Clear data on this device" (staging-dir.ts).
// ============================================================================

import { UPLOAD_STAGING_DIRECTORY } from "./staging-dir";

export const STAGING_CAP_BYTES = 2 * 1024 * 1024 * 1024;

type WritableHandle = FileSystemFileHandle & { createWritable?: () => Promise<FileSystemWritableFileStream> };

async function dir(): Promise<FileSystemDirectoryHandle | null> {
  try {
    if (typeof navigator === "undefined" || typeof navigator.storage?.getDirectory !== "function") return null;
    const root = await navigator.storage.getDirectory();
    return await root.getDirectoryHandle(UPLOAD_STAGING_DIRECTORY, { create: true });
  } catch {
    return null;
  }
}

/** Writable OPFS files in this browser (createWritable on the main thread). */
export function stagingSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.storage?.getDirectory === "function" &&
    typeof FileSystemFileHandle !== "undefined" &&
    "createWritable" in FileSystemFileHandle.prototype
  );
}

/** Room for `size` more bytes, given what is staged already. */
export async function canStage(size: number, stagedBytes: number): Promise<boolean> {
  if (!stagingSupported()) return false;
  if (stagedBytes + size > STAGING_CAP_BYTES) return false;
  try {
    const { quota, usage } = await navigator.storage.estimate();
    if (typeof quota === "number" && typeof usage === "number") return size <= (quota - usage) / 2;
  } catch {
    // unknown: the cap alone decides
  }
  return true;
}

export function newStagedId(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  return c?.randomUUID ? c.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

/** Copy the bytes; true when the whole file is staged. A failed copy is removed. */
export async function stageFile(id: string, file: Blob, signal?: AbortSignal): Promise<boolean> {
  const d = await dir();
  if (!d) return false;
  try {
    const handle = (await d.getFileHandle(id, { create: true })) as WritableHandle;
    if (!handle.createWritable) return false;
    const writable = await handle.createWritable();
    await file.stream().pipeTo(writable, { signal });
    const copy = await handle.getFile();
    if (copy.size === file.size) return true;
  } catch {
    // quota, abort, a browser that refuses: no copy
  }
  await removeStaged(id);
  return false;
}

/** The staged bytes, or null when the copy is gone or incomplete. */
export async function openStaged(id: string, expectedSize: number, name: string, type: string): Promise<File | null> {
  const d = await dir();
  if (!d) return null;
  try {
    const handle = await d.getFileHandle(id);
    const file = await handle.getFile();
    if (file.size !== expectedSize) return null;
    return new File([file], name, { type: type || file.type, lastModified: file.lastModified });
  } catch {
    return null;
  }
}

export async function removeStaged(id: string): Promise<void> {
  const d = await dir();
  try {
    await d?.removeEntry(id);
  } catch {
    // already gone
  }
}

/** Ids of every staged copy (to remove the ones no upload refers to any more). */
export async function listStaged(): Promise<string[]> {
  const d = await dir();
  if (!d) return [];
  const ids: string[] = [];
  try {
    for await (const [name] of (d as unknown as { entries: () => AsyncIterable<[string, FileSystemHandle]> }).entries()) ids.push(name);
  } catch {
    // listing unsupported
  }
  return ids;
}
