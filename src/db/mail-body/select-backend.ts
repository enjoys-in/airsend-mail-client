import type { BodyBackend } from "./types"

export interface BackendChoice {
  /** Start the SQLite store (rejects when unavailable). */
  sqlite: () => Promise<BodyBackend>
  /** The IndexedDB store. */
  indexeddb: () => BodyBackend
  /** SQLite is in use: the old IndexedDB copy (a cache, refilled from the API) can go. */
  onSqlite?: () => void | Promise<void>
  /** Why SQLite was not used. */
  onFallback?: (reason: unknown) => void
}

/** SQLite when it starts, else IndexedDB, so mail always works. Never rejects. */
export async function selectBodyBackend(choice: BackendChoice): Promise<BodyBackend> {
  try {
    const backend = await choice.sqlite()
    try {
      await choice.onSqlite?.()
    } catch {
      // the old copy stays until the next start
    }
    return backend
  } catch (reason) {
    choice.onFallback?.(reason)
    return choice.indexeddb()
  }
}
