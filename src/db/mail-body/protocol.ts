import type { MailBodyEntry } from "./types"

/**
 * Messages between the page and the SQLite worker (sqlite.worker.ts). Every request carries an id;
 * the worker answers each with { id, ok, result } or { id, ok: false, error }.
 */
export interface BodyOps {
  init: { args: void; result: { vfs: string } }
  get: { args: { mailbox: string; messageId: string }; result: MailBodyEntry | null }
  put: { args: { entry: MailBodyEntry }; result: void }
  deleteIds: { args: { mailbox: string; messageIds: string[] }; result: void }
  deleteMailbox: { args: { mailbox: string }; result: void }
  prune: { args: { keep: string[] }; result: string[] }
  wipe: { args: void; result: void }
}
export type BodyOp = keyof BodyOps

export interface RpcRequest<K extends BodyOp = BodyOp> {
  id: number
  op: K
  args: BodyOps[K]["args"]
}
export type RpcResponse = { id: number; ok: true; result?: unknown } | { id: number; ok: false; error: string }

export function isRpcResponse(value: unknown): value is RpcResponse {
  if (!value || typeof value !== "object") return false
  const v = value as Partial<RpcResponse>
  return typeof v.id === "number" && typeof v.ok === "boolean"
}

export class RpcError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "RpcError"
  }
}

export interface RpcClient {
  call<K extends BodyOp>(op: K, args: BodyOps[K]["args"]): Promise<BodyOps[K]["result"]>
  /** Feed every message from the worker here. */
  receive(message: unknown): void
  /** The worker died: every pending call rejects, and so does every later one. */
  fail(reason: string): void
  readonly failed: boolean
}

/** Page side: `post` sends to the worker; a call not answered within `timeoutMs` rejects. */
export function createRpcClient(post: (request: RpcRequest) => void, timeoutMs = 10_000): RpcClient {
  let nextId = 1
  let failure: string | null = null
  const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }>()

  return {
    get failed() {
      return failure !== null
    },
    call(op, args) {
      if (failure) return Promise.reject(new RpcError(failure))
      const id = nextId++
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(id)
          reject(new RpcError(`mail body store: "${op}" timed out`))
        }, timeoutMs)
        pending.set(id, { resolve: resolve as (v: unknown) => void, reject, timer })
        try {
          post({ id, op, args })
        } catch (err) {
          clearTimeout(timer)
          pending.delete(id)
          reject(new RpcError(err instanceof Error ? err.message : String(err)))
        }
      })
    },
    receive(message) {
      if (!isRpcResponse(message)) return
      const call = pending.get(message.id)
      if (!call) return
      pending.delete(message.id)
      clearTimeout(call.timer)
      if (message.ok) call.resolve(message.result)
      else call.reject(new RpcError(message.error))
    },
    fail(reason) {
      failure = reason
      for (const [id, call] of pending) {
        clearTimeout(call.timer)
        call.reject(new RpcError(reason))
        pending.delete(id)
      }
    },
  }
}

export type RpcHandlers = { [K in BodyOp]: (args: BodyOps[K]["args"]) => BodyOps[K]["result"] | Promise<BodyOps[K]["result"]> }

/** Worker side: answers one request (never throws; unknown ops and handler errors become { ok: false }). */
export function createRpcServer(handlers: RpcHandlers) {
  return async (request: unknown): Promise<RpcResponse | null> => {
    if (!request || typeof request !== "object" || typeof (request as RpcRequest).id !== "number") return null
    const { id, op, args } = request as RpcRequest
    const handler = (handlers as Record<string, ((a: unknown) => unknown) | undefined>)[op]
    if (!handler) return { id, ok: false, error: `unknown op "${String(op)}"` }
    try {
      return { id, ok: true, result: await handler(args) }
    } catch (err) {
      return { id, ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  }
}
