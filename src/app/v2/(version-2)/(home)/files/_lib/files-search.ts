// The Files address's query string, read and written the way the files app always has (its links were made by TanStack
// Router's default serializer), so every bookmarked or shared /v2/files link keeps opening the same folder, view or file:
// a value that would read back as JSON (`123`, `true`, `"x"`) is written as a JSON string (`folderId=%22123%22`), and
// reading turns `123`/`true`/`false` into numbers and booleans and parses JSON-looking values.

/** JSON can start with whitespace, ", [, {, -, a digit, or fa/nu/tr. */
const JSON_START = /^(?:\s|["[{\d-]|fa|nu|tr)/;

export type FilesSearch = Record<string, unknown>;

function toValue(raw: string): unknown {
	if (!raw) return "";
	if (raw === "false") return false;
	if (raw === "true") return true;
	return +raw * 0 === 0 && +raw + "" === raw ? +raw : raw;
}

/** `?folderId=%22123%22&view=recent` -> `{ folderId: "123", view: "recent" }`. */
export function parseFilesSearch(query: string): FilesSearch {
	const params = new URLSearchParams(query.startsWith("?") ? query.slice(1) : query);
	const result: FilesSearch = Object.create(null);
	for (const [key, raw] of params.entries()) {
		const value = toValue(raw);
		const previous = result[key];
		if (previous == null) result[key] = value;
		else if (Array.isArray(previous)) previous.push(value);
		else result[key] = [previous, value];
	}
	for (const key in result) {
		const value = result[key];
		if (typeof value !== "string" || !JSON_START.test(value)) continue;
		try {
			result[key] = JSON.parse(value);
		} catch {
			// a plain string
		}
	}
	return result;
}

function stringifyValue(value: unknown): string {
	if (value && typeof value === "object") {
		try {
			return JSON.stringify(value);
		} catch {
			// not serializable: falls through
		}
	} else if (typeof value === "string") {
		if (!JSON_START.test(value)) return value;
		try {
			JSON.parse(value);
			return JSON.stringify(value);
		} catch {
			return value;
		}
	}
	return String(value);
}

/** `{ folderId: "123", id: undefined }` -> `?folderId=%22123%22` (undefined values are left out; nothing -> ""). */
export function stringifyFilesSearch(search: FilesSearch | undefined): string {
	if (!search) return "";
	const params = new URLSearchParams();
	let any = false;
	for (const key in search) {
		const value = search[key];
		if (value === undefined) continue;
		params.set(key, stringifyValue(value));
		any = true;
	}
	return any ? `?${params.toString()}` : "";
}
