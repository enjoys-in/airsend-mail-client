/**
 * Runtime configuration approach:
 *
 * Non-secret runtime values (APP_ENV, APP_URL, CALDEV_URL, etc.) are injected via
 * `window.__RUNTIME_CONFIG__` in the root layout and read with `env()` (constants/config.ts).
 *
 * Server-only settings (APP_SECRET, API_KEY) are never sent to the browser:
 * - HMAC request signing runs server-side (serverAxios, route handlers).
 * - h-panel admin calls go straight to the API with the admin token; the API asks no API key there.
 */

// Nothing to export — all config is accessed via constants/config.ts.
// This file is kept as documentation of the runtime-config approach.
