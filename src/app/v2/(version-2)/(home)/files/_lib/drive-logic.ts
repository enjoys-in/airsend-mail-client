import { differenceInCalendarDays } from "date-fns";
import type { File } from "@/app/v2/(version-2)/(home)/files/_packages/shared";

// Pure rules of the Drive-like views (search dates, Recent, Trash), kept apart from their hooks so they can be tested.

export type SearchModified = "" | "today" | "7d" | "30d" | "year";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * The search's `owner=` from the Owner filter: "me", an email (lowercased), or undefined (anyone; also for a half-typed
 * address, so a search never goes out with one).
 */
export function ownerQuery(owner: string | undefined): string | undefined {
	const value = owner?.trim().toLowerCase() ?? "";
	if (value === "me") return "me";
	return EMAIL.test(value) && value.length <= 254 ? value : undefined;
}

/** The ISO time a "modified" choice starts at. */
export function modifiedAfter(modified: SearchModified, now = new Date()): string | undefined {
	const day = 24 * 60 * 60 * 1000;
	switch (modified) {
		case "today":
			return new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
		case "7d":
			return new Date(now.getTime() - 7 * day).toISOString();
		case "30d":
			return new Date(now.getTime() - 30 * day).toISOString();
		case "year":
			return new Date(now.getFullYear(), 0, 1).toISOString();
		default:
			return undefined;
	}
}

export interface OpenedFile {
	id: string;
	name: string;
	mimeType: string;
	size: number;
	modifiedTime: string;
	parentId: string;
	openedAt: number;
}

export interface RecentFile extends File {
	/** When this device last opened it, if it did. */
	openedAt?: number;
}

export function mergeRecent(opened: OpenedFile[], modified: File[]): RecentFile[] {
	const byId = new Map<string, RecentFile>();
	for (const f of modified) byId.set(f.id, { ...f });
	for (const o of opened) {
		const known = byId.get(o.id);
		if (known) known.openedAt = o.openedAt;
		else byId.set(o.id, { ...(o as unknown as File), type: "file", createdTime: "", openedAt: o.openedAt });
	}
	const when = (f: RecentFile) => Math.max(f.openedAt ?? 0, Date.parse(f.modifiedTime ?? "") || 0);
	return [...byId.values()].sort((a, b) => when(b) - when(a));
}

/** "Deleted for good in 12 days" (or "today"). */
export function purgeLabel(purgeAt: string, now = new Date()): string {
	const days = differenceInCalendarDays(new Date(purgeAt), now);
	if (!Number.isFinite(days)) return "";
	if (days <= 0) return "Deleted for good today";
	return days === 1 ? "Deleted for good tomorrow" : `Deleted for good in ${days} days`;
}
