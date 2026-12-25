import type { File } from "@/app/v2/(version-2)/(home)/files/_packages/shared";

// What kind of file an item is, for the toolbar's type filter, the sort by type, the viewer and the gallery. The
// groups are the files service's search groups (MIME_GROUPS), so a filter and a search mean the same thing. Pure.

export type FileGroup =
	| "folder"
	| "image"
	| "video"
	| "audio"
	| "pdf"
	| "spreadsheet"
	| "presentation"
	| "document"
	| "archive"
	| "other";

export const FILTER_GROUPS: { group: Exclude<FileGroup, "other">; label: string }[] = [
	{ group: "folder", label: "Folders" },
	{ group: "document", label: "Documents" },
	{ group: "spreadsheet", label: "Spreadsheets" },
	{ group: "presentation", label: "Presentations" },
	{ group: "pdf", label: "PDFs" },
	{ group: "image", label: "Images" },
	{ group: "video", label: "Videos" },
	{ group: "audio", label: "Audio" },
	{ group: "archive", label: "Archives" },
];

const EXT: Record<string, FileGroup> = {};
const add = (group: FileGroup, exts: string) => exts.split(" ").forEach(e => (EXT[e] = group));
add("image", "jpg jpeg png gif webp bmp svg heic heif avif tif tiff ico");
add("video", "mp4 m4v mov webm mkv avi wmv flv 3gp ogv");
add("audio", "mp3 wav ogg oga flac aac m4a opus wma");
add("pdf", "pdf");
add("spreadsheet", "xls xlsx xlsm ods csv tsv numbers");
add("presentation", "ppt pptx odp key");
add("document", "doc docx odt rtf txt md markdown pages tex");
add("archive", "zip rar 7z tar gz tgz bz2 xz zst");

export function extensionOf(name: string | undefined): string {
	const dot = name?.lastIndexOf(".") ?? -1;
	return dot > 0 && name ? name.slice(dot + 1).toLowerCase() : "";
}

export function fileGroupOf(file: Pick<File, "name" | "mimeType" | "type">): FileGroup {
	const mime = (file.mimeType ?? "").toLowerCase();
	if (file.type === "folder" || mime.includes("folder")) return "folder";
	if (mime.startsWith("image/") || mime === "application/vnd.google-apps.photo") return "image";
	if (mime.startsWith("video/")) return "video";
	if (mime.startsWith("audio/")) return "audio";
	if (mime === "application/pdf") return "pdf";
	if (mime.includes("spreadsheet") || mime.includes("ms-excel") || mime === "text/csv") return "spreadsheet";
	if (mime.includes("presentation") || mime.includes("powerpoint")) return "presentation";
	if (/zip|rar|7z|x-tar|gzip|x-bzip|x-xz|zstd/.test(mime)) return "archive";
	if (mime.includes("wordprocessing") || mime.includes("msword") || mime === "application/vnd.google-apps.document" || mime === "application/rtf")
		return "document";
	const byExt = EXT[extensionOf(file.name)];
	if (byExt) return byExt;
	if (mime.startsWith("text/")) return "document";
	return "other";
}

/**
 * Whether a file belongs to a filter. "media" (images, videos and audio) is the older filter's name, still accepted
 * in links.
 */
export function matchesGroup(file: Pick<File, "name" | "mimeType" | "type">, filter: string | undefined): boolean {
	if (!filter) return true;
	const group = fileGroupOf(file);
	if (filter === "media") return group === "image" || group === "video" || group === "audio";
	if (filter === "document") return group === "document" || group === "pdf" || group === "spreadsheet" || group === "presentation";
	return group === filter;
}

export type SortBy = "name" | "modified" | "size" | "type";
export interface SortOrder {
	by: SortBy;
	desc: boolean;
}

export const SORT_LABEL: Record<SortBy, string> = { name: "Name", modified: "Last modified", size: "Size", type: "Type" };

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/** Folders first, as in Drive, then by the chosen order; ties by name. Does not change `files`. */
export function sortFiles<T extends Pick<File, "name" | "mimeType" | "type" | "size" | "modifiedTime">>(
	files: readonly T[],
	{ by, desc }: SortOrder
): T[] {
	const sign = desc ? -1 : 1;
	const time = (f: T) => Date.parse(f.modifiedTime ?? "") || 0;
	const byName = (a: T, b: T) => collator.compare(a.name ?? "", b.name ?? "");
	const compare = (a: T, b: T): number => {
		switch (by) {
			case "modified":
				return time(a) - time(b);
			case "size":
				return (Number(a.size) || 0) - (Number(b.size) || 0);
			case "type":
				return collator.compare(fileGroupOf(a), fileGroupOf(b)) || collator.compare(extensionOf(a.name), extensionOf(b.name));
			default:
				return byName(a, b);
		}
	};
	return [...files].sort((a, b) => {
		const folders = Number(fileGroupOf(b) === "folder") - Number(fileGroupOf(a) === "folder");
		if (folders) return folders;
		return sign * compare(a, b) || byName(a, b);
	});
}
