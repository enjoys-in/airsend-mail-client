// The storage page's views besides a folder, chosen in the URL (?view=) so each is a link, Back works and a reload
// stays there: Recent, Starred, Photos & videos, Shared by me, Trash and search results (?view=search&q=&stype=&mod=&owner=). ?id= opens
// a file in the viewer on any of them.

export type DriveView = "recent" | "starred" | "photos" | "shared-by-me" | "trash" | "search";

export const DRIVE_VIEWS: readonly DriveView[] = ["recent", "starred", "photos", "shared-by-me", "trash", "search"];

export type DashboardSearch = {
	folderId?: string;
	/** The toolbar's type filter, from a link. */
	type?: string;
	/** The file open in the viewer. */
	id?: string;
	view?: DriveView;
	/** Search: the text, the type group and the "modified" choice. */
	q?: string;
	stype?: string;
	mod?: string;
	/** Search: the Owner filter ("me" or an email). */
	owner?: string;
};

const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

export function parseDashboardSearch(search: Record<string, unknown>): DashboardSearch {
	const view = str(search.view);
	return {
		folderId: str(search.folderId),
		type: str(search.type),
		id: str(search.id),
		view: DRIVE_VIEWS.includes(view as DriveView) ? (view as DriveView) : undefined,
		q: typeof search.q === "string" ? search.q : typeof search.q === "number" ? String(search.q) : undefined,
		stype: str(search.stype),
		mod: str(search.mod),
		owner: str(search.owner),
	};
}

/** The search of a folder: leaves any view (Recent, a search…) for that folder. */
export function folderSearch(folderId: string): DashboardSearch {
	return folderId === "root" ? {} : { folderId };
}

export const VIEW_TITLE: Record<DriveView, string> = {
	recent: "Recent",
	starred: "Starred",
	photos: "Photos & videos",
	"shared-by-me": "Shared by me",
	trash: "Trash",
	search: "Search results",
};
