// The Airsend web client version shown in the app. Its only source is "version" in package.json:
// next.config.mjs exposes it as NEXT_PUBLIC_APP_VERSION at build time. To release, bump
// package.json, add an entry at the top of src/app/(extra)/change-logs/data.ts and update
// RELEASE_HIGHLIGHT below.

export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || "0.0.0"

/** One line shown next to the version in the landing banner. */
export const RELEASE_HIGHLIGHT = "Redesigned Files with Sharing, Mail Rules, Snooze & Undo Send, and Support Chat"
