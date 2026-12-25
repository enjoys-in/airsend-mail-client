import type { FileSharing } from "@/app/v2/(version-2)/(home)/files/_packages/shared";

// The "Shared" mark of an item: the files service adds `sharing: { link, people }` to listed items only while they
// have an active public link or at least one person. Pure, so it is tested on its own.

/** The item's sharing when it is shared, else null (absent, malformed, or nothing active). */
export function sharingOf(item: { sharing?: unknown } | null | undefined): FileSharing | null {
	const raw = item?.sharing as Partial<FileSharing> | undefined;
	if (!raw || typeof raw !== "object") return null;
	const link = raw.link === true;
	const people = typeof raw.people === "number" && Number.isFinite(raw.people) && raw.people > 0 ? Math.floor(raw.people) : 0;
	return link || people > 0 ? { link, people } : null;
}

/** "Shared with 2 people · link on", "Anyone with the link", "Shared with 1 person". */
export function sharingLabel(sharing: FileSharing): string {
	const people = sharing.people === 1 ? "1 person" : `${sharing.people} people`;
	if (sharing.people > 0 && sharing.link) return `Shared with ${people} · link on`;
	if (sharing.people > 0) return `Shared with ${people}`;
	return "Anyone with the link";
}
