import { markWipePending } from "@/db/wipe-pending"
import { clearLastAccount } from "@/lib/api/last-account"

export type AuthScope = "user" | "admin"

interface LogoutMessage {
  type: "logout"
  scope: AuthScope
  /** "Clear data on this device" or a security event: other tabs drop memory too (this tab deletes the databases). */
  wipe?: boolean
  sender: string
  sentAt: number
}

const CHANNEL_NAME = "airsend-auth"
const STORAGE_KEY = "airsend-auth-logout"

const senderId =
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`

let channel: BroadcastChannel | null = null

function getChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null
  if (!channel) channel = new BroadcastChannel(CHANNEL_NAME)
  return channel
}

function isLogoutMessage(value: unknown): value is LogoutMessage {
  if (typeof value !== "object" || value === null) return false
  const candidate = value as Partial<LogoutMessage>
  return (
    candidate.type === "logout" &&
    (candidate.scope === "user" || candidate.scope === "admin") &&
    typeof candidate.sender === "string"
  )
}

let wiping: Promise<void> | null = null

/**
 * A normal sign-out (this tab, another tab, or an expired session): stored data stays on the device,
 * scoped to the account, so it is all there on signing back in. Only what memory holds goes:
 * mailbox keys and decrypted mails.
 */
export function forgetSessionInMemory(): Promise<void> {
  // Loaded on demand: the mail modules import the API client, which imports this file
  return import("@/lib/mail/local-mail-data")
    .then((m) => m.forgetMailSecrets())
    .catch(() => undefined)
}

/**
 * Clear this device: every local database (mail, bodies, API cache, workspace, tasks, files), the
 * keys and the decrypted mails. Only for security events (account revoked / banned) and the
 * "Sign out and clear data on this device" choice.
 */
export function wipeDeviceData(): Promise<void> {
  if (wiping) return wiping
  // Set now: the module below loads asynchronously and a navigation may come first
  markWipePending()
  wiping = import("@/lib/mail/local-mail-data")
    .then((m) => m.wipeLocalMailData())
    .catch(() => undefined)
    .finally(() => {
      wiping = null
    })
  return wiping
}

/** The wipe, waited for at most `ms` before a full page navigation (the next page start finishes it). */
export function wipeDeviceDataWithin(ms = 1500): Promise<void> {
  return Promise.race([wipeDeviceData(), new Promise<void>((resolve) => setTimeout(resolve, ms))])
}

/** Tell every tab about a sign-out. `wipe`: also clear this device (see wipeDeviceData). */
export function broadcastLogout(scope: AuthScope, options: { wipe?: boolean } = {}): void {
  if (typeof window === "undefined") return
  const wipe = scope === "user" && !!options.wipe
  // The next sign-in must not start from this account's cached profile
  if (scope === "user") clearLastAccount()
  if (scope === "user") void (wipe ? wipeDeviceData() : forgetSessionInMemory())
  const message: LogoutMessage = { type: "logout", scope, wipe, sender: senderId, sentAt: Date.now() }

  const live = getChannel()
  if (live) {
    try {
      live.postMessage(message)
      return
    } catch {
      channel = null
    }
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(message))
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    return
  }
}

export function onRemoteLogout(handler: (scope: AuthScope, wipe: boolean) => void): () => void {
  if (typeof window === "undefined") return () => undefined

  const handle = (value: unknown) => {
    if (!isLogoutMessage(value) || value.sender === senderId) return
    handler(value.scope, !!value.wipe)
  }

  const live = getChannel()
  const onMessage = (event: MessageEvent) => handle(event.data)
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return
    try {
      handle(JSON.parse(event.newValue))
    } catch {
      return
    }
  }

  live?.addEventListener("message", onMessage)
  window.addEventListener("storage", onStorage)

  return () => {
    live?.removeEventListener("message", onMessage)
    window.removeEventListener("storage", onStorage)
  }
}
