/**
 * The account last signed in on this browser, so its cached profile (and with it the mail list,
 * folders and settings, all keyed by account) can render before GET /profile answers.
 * Set when a profile loads or a login succeeds; cleared on every sign-out, so the next sign-in
 * never starts from someone else's data. /profile always confirms it.
 */
const KEY = "airsend:last-account"

export function getLastAccount(): string | null {
  try {
    return typeof window === "undefined" ? null : localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function setLastAccount(email: string | null | undefined): void {
  try {
    if (email) localStorage.setItem(KEY, email.trim().toLowerCase())
  } catch {
    // storage unavailable: the profile just loads from the API
  }
}

export function clearLastAccount(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // storage unavailable
  }
}
