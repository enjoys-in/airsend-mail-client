/**
 * The Files app's pages live under this path of the AirSend Next.js app (`src/app/v2/(version-2)/(home)/files`). Inside
 * the app, pages are named by their path below it (`/dashboard/...`, see `files-nav.tsx`); plain `<a href>`s and
 * `window.location` go through these helpers.
 */
export const FILES_BASE_PATH = "/v2/files";

/** `/dashboard/x` -> `/v2/files/dashboard/x` (browser path). */
export function withFilesBasePath(path: string): string {
	return `${FILES_BASE_PATH}${path === "/" ? "" : path.startsWith("/") ? path : `/${path}`}`;
}
