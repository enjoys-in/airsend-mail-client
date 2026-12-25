// Where a ZIP made in the browser goes. Chrome and Edge (File System Access API): straight into the file the user
// picks, as it is made, so its size doesn't matter. Elsewhere (Firefox, Safari): built in memory and saved at the end,
// up to MEMORY_ZIP_LIMIT. The bytes never go to the files service.

/** Above this, a ZIP built in memory could exhaust the tab: the browser must save it to disk as it goes. */
export const MEMORY_ZIP_LIMIT = 2 * 1024 ** 3;

export const TOO_BIG_FOR_MEMORY =
	"This ZIP would be over 2 GB, too big for this browser to build in memory. Use Chrome or Edge on a computer (they save it to disk as it is made), or select fewer files.";

export class ZipTooBig extends Error {
	constructor() {
		super(TOO_BIG_FOR_MEMORY);
		this.name = "ZipTooBig";
	}
}

export type ZipSink = { kind: "disk"; writable: WritableStream<Uint8Array> } | { kind: "memory" };

interface SaveFilePickerWindow {
	showSaveFilePicker?: (options: {
		suggestedName?: string;
		types?: { description: string; accept: Record<string, string[]> }[];
	}) => Promise<{ createWritable: () => Promise<WritableStream<Uint8Array>> }>;
}

/** Whether the ZIP can be saved to disk as it is made. */
export function canStreamToDisk(): boolean {
	return typeof window !== "undefined" && typeof (window as SaveFilePickerWindow).showSaveFilePicker === "function";
}

/**
 * Asks where to save (the browser's save dialog, where it has one). Call it straight from the click: the dialog needs
 * the user's gesture. Null when the user closed the dialog.
 */
export async function openZipSink(suggestedName: string): Promise<ZipSink | null> {
	const picker = (window as SaveFilePickerWindow).showSaveFilePicker;
	if (!picker) return { kind: "memory" };
	try {
		const handle = await picker.call(window, {
			suggestedName,
			types: [{ description: "ZIP archive", accept: { "application/zip": [".zip"] } }],
		});
		return { kind: "disk", writable: await handle.createWritable() };
	} catch (error) {
		if (error instanceof DOMException && error.name === "AbortError") return null;
		// A picker that refuses (an iframe, a policy): build it in memory instead.
		console.warn("[files] save dialog unavailable, building the ZIP in memory:", error);
		return { kind: "memory" };
	}
}

/** Writes the ZIP stream to the sink: answers the Blob for a memory sink (to save), nothing for disk. */
export async function drainZip(stream: ReadableStream<Uint8Array>, sink: ZipSink, signal: AbortSignal): Promise<Blob | null> {
	if (sink.kind === "disk") {
		// Aborting removes the half-written file (Chrome writes to a temporary file until close).
		await stream.pipeTo(sink.writable, { signal });
		return null;
	}
	const chunks: BlobPart[] = [];
	let size = 0;
	const reader = stream.getReader();
	const onAbort = () => void reader.cancel(signal.reason).catch(() => {});
	signal.addEventListener("abort", onAbort, { once: true });
	try {
		while (true) {
			const { done, value } = await reader.read();
			signal.throwIfAborted();
			if (done) break;
			size += value.byteLength;
			if (size > MEMORY_ZIP_LIMIT) {
				await reader.cancel().catch(() => {});
				throw new ZipTooBig();
			}
			chunks.push(value as Uint8Array<ArrayBuffer>);
		}
	} finally {
		signal.removeEventListener("abort", onAbort);
	}
	return new Blob(chunks, { type: "application/zip" });
}
