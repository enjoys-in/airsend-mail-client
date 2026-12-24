/**
 * A sign-out wipe of the user's local mail data that a page navigation may cut short.
 * The flag is set before the wipe starts and cleared once both databases are gone; when a page
 * starts with the flag still set, the databases are deleted before anything opens them (IndexedDB
 * serves an open request only after a pending delete of the same database), then the flag is cleared.
 * Keys and decrypted mails live in memory only, so a new page starts without them anyway.
 */
export const WIPE_PENDING_KEY = "airsend:wipe-pending"
/** The `airsend` mail database and the `airsend-mailbody` ciphertext cache. */
export const USER_MAIL_DATABASES = ["airsend", "airsend-mailbody"] as const

export function markWipePending(): void {
  try {
    localStorage.setItem(WIPE_PENDING_KEY, String(Date.now()))
  } catch {
    // storage unavailable: nothing to resume from
  }
}

export function clearWipePending(): void {
  try {
    localStorage.removeItem(WIPE_PENDING_KEY)
  } catch {
    // storage unavailable
  }
}

function resumePendingWipe() {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") return
  let pending = false
  try {
    pending = !!localStorage.getItem(WIPE_PENDING_KEY)
  } catch {
    return
  }
  if (!pending) return
  let left: number = USER_MAIL_DATABASES.length
  for (const name of USER_MAIL_DATABASES) {
    const request = indexedDB.deleteDatabase(name)
    // On error the flag stays, and the next page start tries again
    request.onsuccess = () => {
      left -= 1
      if (left === 0) clearWipePending()
    }
  }
}

// Runs once, when the first module that opens one of these databases is loaded
resumePendingWipe()
