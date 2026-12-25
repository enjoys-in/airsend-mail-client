// File and folder names for Files' tree uploads (folder upload, ZIP extract) and for ZIP downloads. Pure: no DOM, no
// network, so the planners that use them can be unit-tested.

/** The service refuses longer names (createFileSchema / updateFileSchema: max 100). */
export const MAX_NAME_LENGTH = 100;

/** "report.final.pdf" → ["report.final", ".pdf"]; ".bashrc" and "README" have no extension. */
export function splitExt(name: string): [base: string, ext: string] {
	const dot = name.lastIndexOf(".");
	if (dot <= 0 || dot === name.length - 1) return [name, ""];
	return [name.slice(0, dot), name.slice(dot)];
}

// Control characters (C0 and DEL) never belong in a name.
const CONTROL = /[\u0000-\u001f\u007f]/g;

/** One path segment as stored in Files: control characters removed, spaces trimmed. "" when nothing usable is left. */
export function cleanSegment(segment: string): string {
	return segment.replace(CONTROL, "").trim();
}

/** Cut a name to `max` characters, keeping its extension when there is room for it. */
export function fitName(name: string, max = MAX_NAME_LENGTH): string {
	if (name.length <= max) return name;
	const [base, ext] = splitExt(name);
	if (ext && ext.length < max / 2) return `${base.slice(0, max - ext.length).trimEnd()}${ext}`;
	return name.slice(0, max).trimEnd();
}

const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

/**
 * One segment of a path inside a downloaded ZIP, safe to extract on Windows, macOS and Linux: no slashes, no
 * control characters, none of `: * ? " < > |`, no trailing dots or spaces, no reserved device names (CON, NUL…).
 * Falls back to "untitled".
 */
export function zipSegment(name: string): string {
	let s = name.replace(CONTROL, "").replace(/[/\\:*?"<>|]/g, "_").trim();
	s = s.replace(/[. ]+$/, "");
	if (!s || s === "." || s === "..") return "untitled";
	if (WINDOWS_RESERVED.test(s)) s = `_${s}`;
	return fitName(s, 200);
}

/**
 * `name`, or "name (1)", "name (2)"… (before the extension for a file) when the directory already uses it. Compared
 * case-insensitively, since Windows and macOS treat "A.txt" and "a.txt" as the same file. Records the name it returns.
 */
export function uniqueName(name: string, used: Set<string>, folder: boolean): string {
	const take = (candidate: string) => {
		used.add(candidate.toLowerCase());
		return candidate;
	};
	if (!used.has(name.toLowerCase())) return take(name);
	const [base, ext] = folder ? [name, ""] : splitExt(name);
	for (let i = 1; ; i++) {
		const candidate = `${base} (${i})${ext}`;
		if (!used.has(candidate.toLowerCase())) return take(candidate);
	}
}

const TYPES: Record<string, string> = {
	txt: "text/plain",
	md: "text/markdown",
	csv: "text/csv",
	html: "text/html",
	htm: "text/html",
	css: "text/css",
	js: "text/javascript",
	json: "application/json",
	xml: "application/xml",
	pdf: "application/pdf",
	zip: "application/zip",
	jpg: "image/jpeg",
	jpeg: "image/jpeg",
	png: "image/png",
	gif: "image/gif",
	webp: "image/webp",
	svg: "image/svg+xml",
	heic: "image/heic",
	mp3: "audio/mpeg",
	wav: "audio/wav",
	ogg: "audio/ogg",
	m4a: "audio/mp4",
	mp4: "video/mp4",
	mov: "video/quicktime",
	webm: "video/webm",
	doc: "application/msword",
	docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
	xls: "application/vnd.ms-excel",
	xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
	ppt: "application/vnd.ms-powerpoint",
	pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

/** The MIME type of a file extracted from a ZIP (which keeps none), from its extension; "" when unknown. */
export function typeFromName(name: string): string {
	const [, ext] = splitExt(name);
	return TYPES[ext.slice(1).toLowerCase()] ?? "";
}
