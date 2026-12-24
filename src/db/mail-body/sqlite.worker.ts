/**
 * Dedicated worker holding the mail body store: SQLite (sqlite-wasm) on the opfs-sahpool VFS, which
 * needs no COOP/COEP headers. The page talks to it through protocol.ts (sqlite-backend.ts).
 * Ciphertext only; keys never reach this worker.
 */
import sqlite3InitModule from "@sqlite.org/sqlite-wasm"
import { bodyHandlers, migrate, type SqlDb } from "./body-sql"
import { createRpcServer, type RpcHandlers } from "./protocol"

const VFS_NAME = "airsend-mailbody"
const DIRECTORY = ".airsend-mailbody"
const FILE = "/bodies.sqlite3"

type Pool = Awaited<ReturnType<Awaited<ReturnType<typeof sqlite3InitModule>>["installOpfsSAHPoolVfs"]>>

let pool: Pool | null = null
let db: (SqlDb & { close(): void }) | null = null
let handlers: ReturnType<typeof bodyHandlers> | null = null
let ready: Promise<void> | null = null

const pendingEviction = new Set<string>()
let evictionTimer: ReturnType<typeof setTimeout> | null = null

function open() {
  if (!pool) throw new Error("pool not installed")
  db = new pool.OpfsSAHPoolDb(FILE) as unknown as SqlDb & { close(): void }
  migrate(db)
  handlers = bodyHandlers(db)
}

function init(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      const sqlite3 = await sqlite3InitModule()
      pool = await sqlite3.installOpfsSAHPoolVfs({ name: VFS_NAME, directory: DIRECTORY, initialCapacity: 4 })
      open()
    })()
    ready.catch(() => {
      ready = null
    })
  }
  return ready
}

function h() {
  if (!handlers) throw new Error("store not initialised")
  return handlers
}

const rpc: RpcHandlers = {
  init: async () => {
    await init()
    return { vfs: VFS_NAME }
  },
  get: (args) => h().get(args),
  put: (args) => {
    h().put(args)
    pendingEviction.add(args.entry.mailbox)
    if (!evictionTimer) {
      evictionTimer = setTimeout(() => {
        evictionTimer = null
        const boxes = [...pendingEviction]
        pendingEviction.clear()
        try {
          h().evict(boxes)
        } catch {
          // best effort
        }
      }, 2000)
    }
  },
  deleteIds: (args) => h().deleteIds(args),
  deleteMailbox: (args) => h().deleteMailbox(args),
  prune: (args) => h().prune(args),
  wipe: async () => {
    // Every row, then the files themselves; the store reopens empty
    try {
      h().clear()
    } catch {
      // the files go anyway
    }
    db?.close()
    db = null
    handlers = null
    await pool?.wipeFiles()
    open()
  },
}

const serve = createRpcServer(rpc)
const scope = self as unknown as { onmessage: ((event: MessageEvent) => void) | null; postMessage(message: unknown): void }
scope.onmessage = async (event: MessageEvent) => {
  const response = await serve(event.data)
  if (response) scope.postMessage(response)
}
