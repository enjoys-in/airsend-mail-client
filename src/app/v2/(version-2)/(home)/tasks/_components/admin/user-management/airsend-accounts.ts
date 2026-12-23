// AirSend owns user accounts (tasks has no sign-up, password or verification flow), so the tasks
// admin sends account actions to the AirSend admin panel.

/** AirSend admin page that creates an account. */
export const AIRSEND_CREATE_ACCOUNT_HREF = "/h-panel/accounts/create";

/** AirSend admin account list, searched to one user (its row has the password reset). */
export function airsendAccountsHref(email: string): string {
  return `/h-panel/accounts?q=${encodeURIComponent(email)}`;
}
