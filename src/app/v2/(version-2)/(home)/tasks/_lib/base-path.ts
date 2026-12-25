/**
 * The Tasks pages are the Next.js routes under this path (see `../layout.tsx`).
 * Links and navigation (`./navigation.tsx`) take paths relative to it; code
 * that reads `window.location` directly goes through these helpers instead.
 */
export const TASKS_BASE_PATH = "/v2/tasks";

/** `/v2/tasks/dashboard/x` -> `/dashboard/x` (router-relative path). */
export function stripTasksBasePath(pathname: string): string {
  if (pathname === TASKS_BASE_PATH) return "/";
  return pathname.startsWith(`${TASKS_BASE_PATH}/`)
    ? pathname.slice(TASKS_BASE_PATH.length)
    : pathname;
}

/** `/dashboard/x` -> `/v2/tasks/dashboard/x` (browser path). */
export function withTasksBasePath(path: string): string {
  return `${TASKS_BASE_PATH}${path.startsWith("/") ? path : `/${path}`}`;
}
