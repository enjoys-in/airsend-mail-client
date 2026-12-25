// Reads a ZIP file in the browser, without loading it whole: the central directory at its end is read first (the
// list of entries, Zip64 included), then each entry's bytes are sliced out of the File when needed. A stored entry is
// that slice as is, a deflated one is inflated as a stream by the browser's own DecompressionStream("deflate-raw").
// Nothing is uploaded or stored by this module.

export interface ZipEntryInfo {
	/** As stored: "a/b/c.txt", a folder ends with "/" (not checked here: see extract-plan for the safety checks). */
	name: string;
	dir: boolean;
	/** 0 stored, 8 deflate; anything else can't be read here. */
	method: number;
	encrypted: boolean;
	compressedSize: number;
	size: number;
	/** Where the entry's local header starts. */
	offset: number;
	lastModified: Date;
}

export class ZipReadError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "ZipReadError";
	}
}

const EOCD = 0x06054b50;
const ZIP64_LOCATOR = 0x07064b50;
const ZIP64_EOCD = 0x06064b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;
const MAX = 0xffffffff;

async function bytes(blob: Blob, start: number, end: number): Promise<DataView> {
	const buf = await blob.slice(start, end).arrayBuffer();
	return new DataView(buf);
}

function u64(view: DataView, at: number): number {
	const value = view.getBigUint64(at, true);
	if (value > BigInt(Number.MAX_SAFE_INTEGER)) throw new ZipReadError("This ZIP is too large to read");
	return Number(value);
}

/** DOS date and time (local time) as a Date. */
function dosDate(date: number, time: number): Date {
	const year = ((date >> 9) & 0x7f) + 1980;
	const month = ((date >> 5) & 0x0f) - 1;
	const day = date & 0x1f;
	const d = new Date(year, month, day || 1, (time >> 11) & 0x1f, (time >> 5) & 0x3f, (time & 0x1f) * 2);
	return Number.isNaN(d.getTime()) ? new Date(0) : d;
}

/** The entries of a ZIP, from its central directory. */
export async function readZipEntries(zip: Blob): Promise<ZipEntryInfo[]> {
	if (zip.size < 22) throw new ZipReadError("This isn't a ZIP file");
	// The end record is in the last 22 bytes plus a comment of up to 64 KiB.
	const tailStart = Math.max(0, zip.size - 22 - 0xffff);
	const tail = await bytes(zip, tailStart, zip.size);
	let eocd = -1;
	for (let i = tail.byteLength - 22; i >= 0; i--) {
		if (tail.getUint32(i, true) === EOCD) {
			eocd = i;
			break;
		}
	}
	if (eocd < 0) throw new ZipReadError("This isn't a ZIP file, or it is damaged");

	let count = tail.getUint16(eocd + 10, true);
	let cdSize = tail.getUint32(eocd + 12, true);
	let cdOffset = tail.getUint32(eocd + 16, true);
	if (tail.getUint16(eocd + 4, true) !== 0 || tail.getUint16(eocd + 6, true) !== 0) {
		throw new ZipReadError("Split (multi-part) ZIP files can't be extracted here");
	}

	// Zip64: the locator sits right before the end record.
	if (count === 0xffff || cdSize === MAX || cdOffset === MAX) {
		const locAt = eocd - 20;
		if (locAt < 0 || tail.getUint32(locAt, true) !== ZIP64_LOCATOR) throw new ZipReadError("This ZIP is damaged");
		const z64At = u64(tail, locAt + 8);
		const z64 = await bytes(zip, z64At, z64At + 56);
		if (z64.getUint32(0, true) !== ZIP64_EOCD) throw new ZipReadError("This ZIP is damaged");
		count = u64(z64, 32);
		cdSize = u64(z64, 40);
		cdOffset = u64(z64, 48);
	}
	if (cdOffset + cdSize > zip.size) throw new ZipReadError("This ZIP is damaged or incomplete");

	const cd = await bytes(zip, cdOffset, cdOffset + cdSize);
	const utf8 = new TextDecoder("utf-8");
	const entries: ZipEntryInfo[] = [];
	let at = 0;
	for (let n = 0; n < count; n++) {
		if (at + 46 > cd.byteLength || cd.getUint32(at, true) !== CENTRAL) throw new ZipReadError("This ZIP is damaged");
		const flags = cd.getUint16(at + 8, true);
		const method = cd.getUint16(at + 10, true);
		const time = cd.getUint16(at + 12, true);
		const date = cd.getUint16(at + 14, true);
		let compressedSize = cd.getUint32(at + 20, true);
		let size = cd.getUint32(at + 24, true);
		const nameLen = cd.getUint16(at + 28, true);
		const extraLen = cd.getUint16(at + 30, true);
		const commentLen = cd.getUint16(at + 32, true);
		const externalAttrs = cd.getUint32(at + 38, true);
		let offset = cd.getUint32(at + 42, true);
		const nameBytes = new Uint8Array(cd.buffer, cd.byteOffset + at + 46, nameLen);
		// Bit 11: UTF-8. Older archivers wrote the system code page; UTF-8 decoding keeps ASCII right either way.
		const name = utf8.decode(nameBytes);

		// Zip64 extra field (0x0001): the 64-bit values, in order, for the fields that are 0xFFFFFFFF.
		let e = at + 46 + nameLen;
		const extraEnd = e + extraLen;
		while (e + 4 <= extraEnd) {
			const id = cd.getUint16(e, true);
			const len = cd.getUint16(e + 2, true);
			if (id === 0x0001) {
				let p = e + 4;
				const fieldEnd = e + 4 + len;
				if (size === MAX && p + 8 <= fieldEnd) {
					size = u64(cd, p);
					p += 8;
				}
				if (compressedSize === MAX && p + 8 <= fieldEnd) {
					compressedSize = u64(cd, p);
					p += 8;
				}
				if (offset === MAX && p + 8 <= fieldEnd) offset = u64(cd, p);
			}
			e += 4 + len;
		}

		const msDosDir = (externalAttrs & 0x10) !== 0;
		entries.push({
			name,
			dir: name.endsWith("/") || name.endsWith("\\") || (msDosDir && size === 0),
			method,
			encrypted: (flags & 0x1) !== 0,
			compressedSize,
			size,
			offset,
			lastModified: dosDate(date, time),
		});
		at += 46 + nameLen + extraLen + commentLen;
	}
	return entries;
}

/** Whether this browser can inflate deflated entries. */
export function canInflate(): boolean {
	if (typeof DecompressionStream === "undefined") return false;
	try {
		new DecompressionStream("deflate-raw");
		return true;
	} catch {
		return false;
	}
}

/** Why an entry can't be extracted here, or null. */
export function unreadableReason(entry: ZipEntryInfo): string | null {
	if (entry.encrypted) return "password-protected";
	if (entry.method !== 0 && entry.method !== 8) return "unsupported compression";
	return null;
}

/** One entry's bytes, as a stream (inflated as it is read). */
export async function openZipEntry(zip: Blob, entry: ZipEntryInfo): Promise<ReadableStream<Uint8Array>> {
	const reason = unreadableReason(entry);
	if (reason) throw new ZipReadError(`"${entry.name}" is ${reason}`);
	const local = await bytes(zip, entry.offset, entry.offset + 30);
	if (local.getUint32(0, true) !== LOCAL) throw new ZipReadError(`"${entry.name}" is damaged`);
	const start = entry.offset + 30 + local.getUint16(26, true) + local.getUint16(28, true);
	const end = start + entry.compressedSize;
	if (end > zip.size) throw new ZipReadError(`"${entry.name}" is incomplete`);
	const raw = zip.slice(start, end).stream() as ReadableStream<Uint8Array>;
	if (entry.method === 0) return raw;
	return raw.pipeThrough(new DecompressionStream("deflate-raw") as unknown as TransformStream<Uint8Array, Uint8Array>);
}

/** One entry as a File, ready for the upload queue. A stored entry is a slice of the ZIP (no copy). */
export async function zipEntryFile(zip: Blob, entry: ZipEntryInfo, name: string, type = ""): Promise<File> {
	const reason = unreadableReason(entry);
	if (reason) throw new ZipReadError(`"${entry.name}" is ${reason}`);
	let blob: Blob;
	if (entry.method === 0) {
		const local = await bytes(zip, entry.offset, entry.offset + 30);
		if (local.getUint32(0, true) !== LOCAL) throw new ZipReadError(`"${entry.name}" is damaged`);
		const start = entry.offset + 30 + local.getUint16(26, true) + local.getUint16(28, true);
		blob = zip.slice(start, start + entry.compressedSize);
	} else {
		blob = await new Response(await openZipEntry(zip, entry)).blob();
	}
	if (blob.size !== entry.size) throw new ZipReadError(`"${entry.name}" is damaged (its size doesn't match)`);
	return new File([blob], name, { type, lastModified: entry.lastModified.getTime() });
}
