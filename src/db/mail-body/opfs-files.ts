/** OPFS directory of the SQLite body store (sqlite.worker.ts uses it as its opfs-sahpool directory). */
export const SQLITE_BODY_DIRECTORY = ".airsend-mailbody"

/**
 * Remove the store's OPFS files from the page: the device wipe when no worker holds them (the
 * next-start resume runs before the store starts). True when they are gone or never existed.
 */
export async function removeSqliteBodyFiles(): Promise<boolean> {
  try {
    if (typeof navigator === "undefined" || typeof navigator.storage?.getDirectory !== "function") return true
    const root = await navigator.storage.getDirectory()
    await root.removeEntry(SQLITE_BODY_DIRECTORY, { recursive: true })
    return true
  } catch (err) {
    // Not there: nothing to remove. Held by a worker (another tab): the next start tries again.
    return (err as { name?: string })?.name === "NotFoundError"
  }
}
