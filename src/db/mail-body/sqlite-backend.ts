import { createRpcClient, type RpcClient } from "./protocol"
import type { BodyBackend } from "./types"

/**
 * Browsers that may run the opfs-sahpool VFS: workers and OPFS. Sync access handles exist only
 * inside workers, so the worker's own start (init) is the real test.
 */
export function sqliteSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof Worker !== "undefined" &&
    typeof navigator !== "undefined" &&
    typeof navigator.storage?.getDirectory === "function"
  )
}

/**
 * The store in a dedicated worker. Rejects when the worker or the VFS cannot start (old Safari,
 * Firefox private mode, the pool held by another tab): the caller falls back to IndexedDB.
 */
export async function createSqliteBackend(initTimeoutMs = 8000): Promise<BodyBackend> {
  if (!sqliteSupported()) throw new Error("SQLite on OPFS is not available here")
  const worker = new Worker(new URL("./sqlite.worker.ts", import.meta.url), { type: "module", name: "airsend-mailbody" })
  const client: RpcClient = createRpcClient((request) => worker.postMessage(request), 15_000)
  worker.onmessage = (event) => client.receive(event.data)
  worker.onerror = (event) => {
    event.preventDefault?.()
    client.fail(`mail body worker failed: ${event.message || "error"}`)
  }
  worker.onmessageerror = () => client.fail("mail body worker: unreadable message")

  try {
    await Promise.race([
      client.call("init", undefined),
      new Promise((_, reject) => setTimeout(() => reject(new Error("mail body worker did not start")), initTimeoutMs)),
    ])
  } catch (err) {
    client.fail("not started")
    worker.terminate()
    throw err
  }

  return {
    kind: "sqlite",
    get: async (mailbox, messageId) => (await client.call("get", { mailbox, messageId })) ?? undefined,
    put: (entry) => client.call("put", { entry }),
    deleteIds: (mailbox, messageIds) => client.call("deleteIds", { mailbox, messageIds }),
    deleteMailbox: (mailbox) => client.call("deleteMailbox", { mailbox }),
    prune: (keep) => client.call("prune", { keep }),
    wipe: () => client.call("wipe", undefined),
  }
}
