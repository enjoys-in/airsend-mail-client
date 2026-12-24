/**
 * Runtime configuration approach:
 *
 * `ENCRYPTION_KEY` is read in the server component (layout.tsx) and passed as a
 * prop to RuntimeConfigProvider (client component), which calls setSecurityConfig()
 * to store it in module-level memory — no window globals.
 *
 * - `APP_SECRET` stays on the server. HMAC signing runs server-side (serverAxios,
 *   route handlers); the browser can ask /api/sign, which needs a signed-in session.
 * - AES encrypt/decrypt is done client-side using CryptoJS.AES.
 *
 * Non-secret runtime values (APP_ENV, APP_URL, API_KEY, etc.) are
 * injected via `window.__RUNTIME_CONFIG__` in the root layout.
 */

// Nothing to export — all config is accessed via security.ts and constants/config.ts.
// This file is kept as documentation of the runtime-config approach.
