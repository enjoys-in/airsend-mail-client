import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { CheckSquare, FileArchive, FolderInput, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogDescription } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { File } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { useBulkActions } from "@/app/v2/(version-2)/(home)/files/_hooks/useBulkActions";
import { isFolderItem } from "@/app/v2/(version-2)/(home)/files/_lib/drive-walk";
import { MoveToDialog } from "@/app/v2/(version-2)/(home)/files/_components/dialogs/move-to-dialog";
import { useTrashSupported } from "@/app/v2/(version-2)/(home)/files/_hooks/useDriveViews";
import {
	FilesDialog,
	FilesDialogBody,
	FilesDialogContent,
	FilesDialogFooter,
	FilesDialogHeader,
} from "@/app/v2/(version-2)/(home)/files/_components/dialogs/files-dialog";
import type { FileMenuEntry } from "./file-menu-items";

// Selecting several files and folders, like the mail list: the icon turns into a checkbox on hover (always once
// something is selected), Ctrl/Cmd-click adds one, Shift-click a range, a click toggles while a selection is open, Esc
// clears. The selection bar replaces the toolbar with Select all, Download ZIP, Move to…, Delete and the count. A selection belongs to
// the open folder: opening another one starts empty.

export interface FileSelection {
	/** The selected items, in list order (only ones still in the list). */
	files: File[];
	count: number;
	isSelected: (id: string) => boolean;
	/** `range`: from the last item clicked (Shift); `add`: keep the others (Ctrl/Cmd, the checkbox). */
	toggle: (id: string, how?: { range?: boolean }) => void;
	selectAll: () => void;
	clear: () => void;
	allSelected: boolean;
	/** The bulk menu (right-click / ⋮ on a selected item while several are selected). */
	menu: FileMenuEntry[];
	/** Asks for the bulk dialogs. */
	requestDelete: () => void;
	requestMove: () => void;
	/** Download as ZIP (made in this browser), for these items. */
	zip?: (files: File[]) => void;
}

const SelectionContext = createContext<FileSelection | null>(null);

export function useFileSelection() {
	return useContext(SelectionContext);
}

const NONE = new Set<string>();

/** `rows`: the items in the order they are shown. `folderId`: the open folder (the selection is per folder). */
export function FileSelectionProvider({
	rows,
	folderId,
	onZip,
	children,
}: {
	rows: File[];
	folderId: string;
	/** Download as ZIP: in the selection bar, the bulk menu and each folder's menu. */
	onZip?: (files: File[]) => void;
	children: ReactNode;
}) {
	const [state, setState] = useState<{ folder: string; ids: Set<string>; anchor: string | null }>({
		folder: folderId,
		ids: NONE,
		anchor: null,
	});
	const ids = state.folder === folderId ? state.ids : NONE;
	const anchor = state.folder === folderId ? state.anchor : null;
	const files = useMemo(() => rows.filter(r => ids.has(r.id)), [rows, ids]);
	const [dialog, setDialog] = useState<"delete" | "move" | null>(null);

	const toggle = useCallback(
		(id: string, how?: { range?: boolean }) => {
			const next = new Set(ids);
			if (how?.range && anchor) {
				const order = rows.map(r => r.id);
				const [a, b] = [order.indexOf(anchor), order.indexOf(id)].sort((x, y) => x - y);
				if (a >= 0) {
					for (const rowId of order.slice(a, b + 1)) next.add(rowId);
					return setState({ folder: folderId, ids: next, anchor });
				}
			}
			if (next.has(id)) next.delete(id);
			else next.add(id);
			setState({ folder: folderId, ids: next, anchor: id });
		},
		[ids, anchor, rows, folderId]
	);
	const selectAll = useCallback(
		() => setState({ folder: folderId, ids: new Set(rows.map(r => r.id)), anchor }),
		[rows, folderId, anchor]
	);
	const clear = useCallback(() => setState({ folder: folderId, ids: NONE, anchor: null }), [folderId]);

	const count = files.length;
	// Esc clears the selection (not while a dialog or menu is open: those close first).
	useEffect(() => {
		if (count === 0) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key !== "Escape" || e.defaultPrevented || dialog) return;
			if (document.querySelector("[role=dialog],[role=menu]")) return;
			clear();
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, [count, clear, dialog]);

	const menu = useMemo<FileMenuEntry[]>(
		() => [
			...(onZip ? [{ label: `Download ${count} as ZIP`, icon: FileArchive, run: () => onZip(files) }] : []),
			{ label: `Move ${count} to…`, icon: FolderInput, run: () => setDialog("move") },
			"separator",
			{ label: "Clear selection", icon: X, run: clear },
			"separator",
			{ label: `Delete ${count}`, icon: Trash2, run: () => setDialog("delete"), destructive: true },
		],
		[onZip, files, count, clear]
	);

	const value = useMemo<FileSelection>(
		() => ({
			files,
			count,
			isSelected: (id: string) => ids.has(id),
			toggle,
			selectAll,
			clear,
			allSelected: count > 0 && count === rows.length,
			menu,
			requestDelete: () => setDialog("delete"),
			requestMove: () => setDialog("move"),
			zip: onZip,
		}),
		[files, count, ids, toggle, selectAll, clear, rows.length, menu, onZip]
	);

	return (
		<SelectionContext.Provider value={value}>
			{children}
			<BulkDeleteDialog open={dialog === "delete"} onClose={() => setDialog(null)} files={files} onDone={clear} />
			<BulkMoveDialog open={dialog === "move"} onClose={() => setDialog(null)} files={files} fromParentId={folderId} onDone={clear} />
		</SelectionContext.Provider>
	);
}

const itemsLabel = (n: number) => (n === 1 ? "1 item" : `${n} items`);

function BulkDeleteDialog({ open, onClose, files, onDone }: { open: boolean; onClose: () => void; files: File[]; onDone: () => void }) {
	const { bulkDelete } = useBulkActions();
	const trash = useTrashSupported();
	const [progress, setProgress] = useState<number | null>(null);
	const folders = files.filter(isFolderItem).length;

	const run = async () => {
		const items = [...files];
		setProgress(0);
		try {
			const result = await bulkDelete(items, done => setProgress(done));
			for (const warning of new Set(result.warnings)) toast.warning(warning);
			if (result.done > 0) toast.success(trash ? `${itemsLabel(result.done)} moved to the trash` : `${itemsLabel(result.done)} deleted`);
			if (result.failed > 0) toast.error(`${itemsLabel(result.failed)} could not be deleted`);
			onDone();
			onClose();
		} finally {
			setProgress(null);
		}
	};

	const busy = progress !== null;
	return (
		<FilesDialog open={open} onOpenChange={o => !o && !busy && onClose()}>
			<FilesDialogContent size="md">
				<FilesDialogHeader
					icon={<Trash2 className="text-destructive" />}
					title={trash ? `Move ${itemsLabel(files.length)} to the trash` : `Delete ${itemsLabel(files.length)}`}
				/>
				<FilesDialogBody className="space-y-3">
					<DialogDescription className="text-sm">
						{trash ? (
							<>
								{itemsLabel(files.length)} go to the trash{folders > 0 && ", folders with everything in them"}. They can be
								restored from there for 30 days.
							</>
						) : (
							<>
								Are you sure you want to delete {itemsLabel(files.length)}? This action cannot be undone.
								{folders > 0 && " All files and subfolders inside the selected folders will also be deleted."}
							</>
						)}
					</DialogDescription>
					<ul className="max-h-32 space-y-0.5 overflow-y-auto text-xs text-muted-foreground">
						{files.slice(0, 8).map(f => (
							<li key={f.id} className="truncate">
								{f.name}
							</li>
						))}
						{files.length > 8 && <li>… and {files.length - 8} more</li>}
					</ul>
					{busy && (
						<div className="space-y-1" role="status">
							<Progress value={(progress / Math.max(1, files.length)) * 100} className="h-1.5" />
							<p className="text-xs text-muted-foreground">
								{trash ? "Moving" : "Deleting"} {Math.min(progress + 1, files.length)} of {files.length}…
							</p>
						</div>
					)}
				</FilesDialogBody>
				<FilesDialogFooter>
					<Button variant="outline" onClick={onClose} disabled={busy}>
						Cancel
					</Button>
					<Button variant="destructive" onClick={() => void run()} disabled={busy || files.length === 0}>
						{busy ? (trash ? "Moving…" : "Deleting…") : trash ? "Move to trash" : "Delete"}
					</Button>
				</FilesDialogFooter>
			</FilesDialogContent>
		</FilesDialog>
	);
}

function BulkMoveDialog({
	open,
	onClose,
	files,
	fromParentId,
	onDone,
}: {
	open: boolean;
	onClose: () => void;
	files: File[];
	fromParentId: string;
	onDone: () => void;
}) {
	const { bulkMove } = useBulkActions();
	const excludeIds = useMemo(() => new Set(files.filter(isFolderItem).map(f => f.id)), [files]);
	return (
		<MoveToDialog
			open={open}
			onOpenChange={o => !o && onClose()}
			what={itemsLabel(files.length)}
			fromParentId={fromParentId}
			excludeIds={excludeIds}
			onMove={async (targetId, targetName) => {
				const items = [...files];
				const toastId = toast.loading(`Moving ${itemsLabel(items.length)}…`);
				const result = await bulkMove(items, fromParentId, targetId, done =>
					toast.loading(`Moving ${done} of ${items.length}…`, { id: toastId })
				);
				if (result.failed > 0) {
					toast.error(`${itemsLabel(result.failed)} could not be moved to "${targetName}"`, { id: toastId });
				} else {
					toast.success(`${itemsLabel(result.done)} moved to "${targetName}"`, { id: toastId });
				}
				onDone();
			}}
		/>
	);
}

/** The icon of an item, which turns into its checkbox on hover, and stays one while anything is selected. */
export function SelectableIcon({ file, icon, className }: { file: File; icon: ReactNode; className?: string }) {
	const selection = useFileSelection();
	if (!selection) return <span className={cn("shrink-0", className)}>{icon}</span>;
	const checked = selection.isSelected(file.id);
	const showBox = selection.count > 0;
	return (
		<span className={cn("relative flex shrink-0 items-center justify-center", className)}>
			<span className={cn("flex items-center", showBox ? "invisible" : "md:group-hover:invisible")}>{icon}</span>
			<span
				className={cn("absolute inset-0 flex items-center justify-center", showBox ? "flex" : "hidden md:group-hover:flex")}
				onClick={e => e.stopPropagation()}
				onDoubleClick={e => e.stopPropagation()}
			>
				<Checkbox
					aria-label={`Select ${file.name}`}
					className="size-4 rounded-[5px] border-muted-foreground/40 data-[state=checked]:border-blue-600 data-[state=checked]:bg-blue-600 [&_svg]:size-3"
					checked={checked}
					onClick={e => {
						e.stopPropagation();
						if (e.shiftKey) {
							e.preventDefault();
							selection.toggle(file.id, { range: true });
						}
					}}
					onCheckedChange={() => selection.toggle(file.id)}
				/>
			</span>
		</span>
	);
}

/** Click handling of an item: Ctrl/Cmd toggles it, Shift selects a range, a plain click toggles while selecting. */
export function selectionClick(selection: FileSelection | null, file: File) {
	return (e: React.MouseEvent) => {
		if (!selection) return;
		if (e.shiftKey) {
			e.preventDefault();
			window.getSelection()?.removeAllRanges();
			return selection.toggle(file.id, { range: true });
		}
		if (e.metaKey || e.ctrlKey || selection.count > 0) selection.toggle(file.id);
	};
}

export const SELECTED_ROW = "bg-blue-500/5 dark:bg-blue-500/10";

/** Replaces the toolbar while something is selected, like the mail list's selection bar. */
export function SelectionBar({ actions }: { actions?: ReactNode }) {
	const selection = useFileSelection();
	if (!selection || selection.count === 0) return null;
	const { count, allSelected } = selection;
	const TOOL = "h-7 gap-1.5 rounded-lg px-2 text-xs";
	return (
		<div
			className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border/40 bg-background/95 px-3 text-foreground backdrop-blur-xl animate-in slide-in-from-top-1 duration-200 supports-[backdrop-filter]:bg-background/60"
			role="toolbar"
			aria-label="Selection"
		>
			<div className="flex min-w-0 items-center gap-0.5 overflow-x-auto">
				<Button variant="ghost" size="sm" className={TOOL} onClick={allSelected ? selection.clear : selection.selectAll}>
					<CheckSquare className="size-3.5" />
					{allSelected ? "Unselect" : "Select all"}
				</Button>
				{actions}
				{selection.zip && (
					<Button variant="ghost" size="sm" className={TOOL} onClick={() => selection.zip?.(selection.files)}>
						<FileArchive className="size-3.5" />
						<span className="hidden sm:inline">Download ZIP</span>
						<span className="sr-only sm:hidden">Download ZIP</span>
					</Button>
				)}
				<Button variant="ghost" size="sm" className={TOOL} onClick={selection.requestMove}>
					<FolderInput className="size-3.5" />
					<span className="hidden sm:inline">Move to…</span>
					<span className="sr-only sm:hidden">Move to…</span>
				</Button>
				<Button
					variant="ghost"
					size="sm"
					className={cn(TOOL, "text-destructive hover:bg-destructive/10 hover:text-destructive")}
					onClick={selection.requestDelete}
				>
					<Trash2 className="size-3.5" />
					<span className="hidden sm:inline">Delete</span>
					<span className="sr-only sm:hidden">Delete</span>
				</Button>
			</div>
			<div className="flex shrink-0 items-center gap-1">
				<span className="text-[11px] font-medium tabular-nums text-muted-foreground" aria-live="polite">
					{count} selected
				</span>
				<Button variant="ghost" size="icon" className="size-7 rounded-lg" onClick={selection.clear} title="Clear selection (Esc)">
					<X className="size-3.5" />
					<span className="sr-only">Clear selection</span>
				</Button>
			</div>
		</div>
	);
}
