// What the files cache must not keep: direct download links (a storage provider may hand out presigned, expiring URLs)
// and anything that carries a share token. A cached item without them falls back to the API (download through the
// files server), and the next fetch brings fresh links for the screen.

const DROPPED_KEYS = new Set(["webContentLink", "downloadUrl", "downloadLink", "thumbnailLink", "token", "url"]);

export function stripExpiringLinks<T>(value: T): T {
	return strip(value, 0) as T;
}

function strip(value: unknown, depth: number): unknown {
	if (depth > 6 || value === null || typeof value !== "object") return value;
	if (value instanceof Date) return value;
	if (Array.isArray(value)) return value.map(item => strip(item, depth + 1));
	const out: Record<string, unknown> = {};
	for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
		if (DROPPED_KEYS.has(key)) continue;
		out[key] = strip(item, depth + 1);
	}
	return out;
}
