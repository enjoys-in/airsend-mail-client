/**
 * The IMAP server's echo of new mail it was given: a message.received from source "imap" with no payload.source.
 * The web gets the same mail by its own @@NEW_MAIL_RECEIVED push, so the echo only matters when that push was missed.
 * An IMAP client's APPEND says payload.source "imap.append" and is a mail the web has not seen.
 *
 * Pure, so it runs under the unit tests (arrival-echo.test.ts).
 */

/** How long an arrival echo waits for the mail's own push before its folder is reloaded. */
export const ARRIVAL_ECHO_WAIT_MS = 1500

export function isArrivalEcho(event: { source?: string; payload?: unknown } | null | undefined): boolean {
  const payload = event?.payload as { source?: unknown } | undefined
  return event?.source === "imap" && !payload?.source
}
