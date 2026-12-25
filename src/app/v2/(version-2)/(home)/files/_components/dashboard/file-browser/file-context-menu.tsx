import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuSeparator,
	ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { FileArchive, ImagePlus, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { FILE_MENU, type FileMenuEntry } from "./file-menu-items";
import type { FileItemActions } from "./use-file-item-actions";
import { MENU_CONTENT, MENU_ITEM, MENU_ITEM_DANGER, MENU_SEPARATOR } from "./menu-styles";
import { NEW_ENTRIES, useNewActions } from "@/app/v2/(version-2)/(home)/files/_components/new-actions";

const CONTENT = cn(MENU_CONTENT, "animate-in fade-in-0 zoom-in-95 duration-150");

function MenuEntries({ entries }: { entries: FileMenuEntry[] }) {
	return entries.map((entry, i) =>
		entry === "separator" ? (
			<ContextMenuSeparator key={i} className={MENU_SEPARATOR} />
		) : (
			<ContextMenuItem key={entry.label} onSelect={entry.run} className={cn(MENU_ITEM, entry.destructive && MENU_ITEM_DANGER)}>
				<entry.icon /> {entry.label}
			</ContextMenuItem>
		)
	);
}

/** Right-click menu of one file or folder (grid, list and details views), styled like the mail list's menu. */
export function FileContextMenu({
	actions,
	refresh,
	entries,
	children,
}: {
	actions: FileItemActions;
	refresh: () => void;
	/** Instead of the item's own menu (the selection's menu while several are selected). */
	entries?: FileMenuEntry[];
	children: ReactNode;
}) {
	return (
		<ContextMenu>
			<ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
			<ContextMenuContent className={CONTENT}>
				<MenuEntries entries={entries ?? FILE_MENU(actions, refresh)} />
			</ContextMenuContent>
		</ContextMenu>
	);
}

/**
 * Right-click on empty space in the file area: New folder, Upload files, Upload folder (the New menu's actions, in this
 * folder), Download folder as ZIP, then Refresh (reloads the list, not the page).
 */
export function EmptyAreaContextMenu({
	refresh,
	onZipFolder,
	onMakeThumbnails,
	newEntries = true,
	children,
}: {
	refresh: () => void;
	/** S3: draw the thumbnails this folder's images and videos are missing. */
	onMakeThumbnails?: () => void;
	/** New folder / Upload: only where the list is one folder. */
	newEntries?: boolean;
	/** Download this folder as ZIP (left out for an empty folder). */
	onZipFolder?: () => void;
	children: ReactNode;
}) {
	const newActions = useNewActions();
	const entries: FileMenuEntry[] = [];
	if (newActions && newEntries) {
		// New folder first, as in the desktop file managers' menus.
		for (const action of ["create-folder", "upload-files", "upload-folder"] as const) {
			const entry = NEW_ENTRIES.find(e => e.action === action)!;
			entries.push({ label: entry.label, icon: entry.icon, run: () => newActions.open(action) });
		}
		entries.push("separator");
	}
	if (onZipFolder) entries.push({ label: "Download folder as ZIP", icon: FileArchive, run: onZipFolder }, "separator");
	if (onMakeThumbnails) entries.push({ label: "Generate missing thumbnails", icon: ImagePlus, run: onMakeThumbnails }, "separator");
	entries.push({ label: "Refresh", icon: RefreshCw, run: refresh });
	return (
		<ContextMenu>
			<ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
			<ContextMenuContent className={cn(CONTENT, "w-48")}>
				<MenuEntries entries={entries} />
			</ContextMenuContent>
		</ContextMenu>
	);
}
