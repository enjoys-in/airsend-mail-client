import { CheckSquare, Copy, Download, FileArchive, ExternalLink, Info, Pencil, RefreshCw, Share2, Star, StarOff, Trash2 } from "lucide-react";
import type { FileItemActions } from "./use-file-item-actions";

// One list of menu items for both the "⋮" dropdown and the right-click menu, so they never drift apart.

export type FileMenuEntry =
	| "separator"
	| { label: string; icon: typeof Copy; run: () => void; destructive?: boolean };

export function FILE_MENU(a: FileItemActions, refresh?: () => void): FileMenuEntry[] {
	const entries: (FileMenuEntry | false)[] = [
		{ label: a.isFolder ? "Open" : "Open / Preview", icon: ExternalLink, run: a.open },
		!a.isFolder && { label: "Download", icon: Download, run: a.download },
		a.isFolder && !!a.downloadZip && { label: "Download as ZIP", icon: FileArchive, run: a.downloadZip },
		!!a.select && { label: a.selected ? "Unselect" : "Select", icon: CheckSquare, run: a.select },
		"separator",
		{ label: a.isPinned ? "Remove from Starred" : "Add to Starred", icon: a.isPinned ? StarOff : Star, run: a.togglePin },
		{ label: "Share…", icon: Share2, run: a.share },
		{ label: "Copy link", icon: Copy, run: a.copyLink },
		{ label: "Details", icon: Info, run: a.details },
		"separator",
		{ label: "Rename", icon: Pencil, run: a.rename },
		{ label: a.trash ? "Move to trash" : "Delete", icon: Trash2, run: a.remove, destructive: true },
		!!refresh && "separator",
		!!refresh && { label: "Refresh", icon: RefreshCw, run: refresh },
	];
	return entries.filter((e): e is FileMenuEntry => e !== false);
}
