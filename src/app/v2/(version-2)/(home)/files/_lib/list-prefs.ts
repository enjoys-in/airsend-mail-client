import { useState } from "react";
import { filesCacheScope } from "./session";
import type { SortBy, SortOrder } from "./file-types";

// The list's sort order and type filter, remembered per signed-in user on this browser (localStorage, like the view
// mode): `files:list-prefs:<email>`. Nothing secret, nothing per file.

export interface ListPrefs {
	sort: SortOrder;
	/** A FileGroup (or "media"), or "" for everything. */
	type: string;
}

const DEFAULT: ListPrefs = { sort: { by: "name", desc: false }, type: "" };
const SORTS: SortBy[] = ["name", "modified", "size", "type"];

const keyOf = () => `files:list-prefs:${filesCacheScope()?.email.toLowerCase() ?? "-"}`;

function read(): ListPrefs {
	try {
		const raw = JSON.parse(window.localStorage.getItem(keyOf()) ?? "null") as Partial<ListPrefs> | null;
		if (!raw) return DEFAULT;
		const by = SORTS.includes(raw.sort?.by as SortBy) ? (raw.sort!.by as SortBy) : DEFAULT.sort.by;
		return { sort: { by, desc: !!raw.sort?.desc }, type: typeof raw.type === "string" ? raw.type : "" };
	} catch {
		return DEFAULT;
	}
}

export function useListPrefs() {
	const [prefs, setPrefs] = useState<ListPrefs>(read);
	const update = (next: Partial<ListPrefs>) => {
		const merged = { ...prefs, ...next };
		setPrefs(merged);
		try {
			window.localStorage.setItem(keyOf(), JSON.stringify(merged));
		} catch {
			// private mode: not remembered
		}
	};
	return [prefs, update] as const;
}
