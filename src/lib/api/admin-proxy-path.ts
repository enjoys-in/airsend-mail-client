/** Where the admin proxy (src/app/api/v1/admin/[...path]) may send a request. */
export const ADMIN_API_PREFIX = "/api/v1/admin/"

/** A path segment that cannot climb out of the admin route group, checked as given and decoded. */
function isSafeSegment(segment: string): boolean {
    let decoded: string
    try {
        decoded = decodeURIComponent(segment)
    } catch {
        return false
    }
    return [segment, decoded].every((value) => value !== "" && value !== "." && value !== ".." && !/[/\\]/.test(value))
}

/**
 * The API URL for an admin proxy request, or null when the path is not a plain path under
 * /api/v1/admin/ (empty, ".", ".." or slash-carrying segments, or anything that resolves elsewhere).
 */
export function adminProxyTarget(baseUrl: string, segments: string[], search: string): string | null {
    if (segments.length === 0 || !segments.every(isSafeSegment)) return null
    const base = baseUrl.replace(/\/+$/, "")
    const target = `${base}${ADMIN_API_PREFIX}${segments.map(encodeURIComponent).join("/")}${search}`
    try {
        const url = new URL(target)
        if (url.origin !== new URL(base).origin || !url.pathname.startsWith(ADMIN_API_PREFIX)) return null
    } catch {
        return null
    }
    return target
}
