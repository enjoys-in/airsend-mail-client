import { TableCell, TableRow } from "@/components/ui/table";
import { formatFileSize, type File } from "../../../_packages/shared";
import { cn } from "@/lib/utils";
import { flexRender, type Row } from "@tanstack/react-table";
import { useDraggable, useDroppable } from "@dnd-kit/react";
import { pointerIntersection } from "@dnd-kit/collision";
import { Star } from "lucide-react";
import { useFileItemActions, isFolderFile, type FileItemActions } from "./use-file-item-actions";
import { FileContextMenu } from "./file-context-menu";
import { FileActions } from "./file-actions";
import { getModernFileIcon } from ".";
import { FileThumb } from "../../common/file-thumb";
import { SharedMark } from "../../common/shared-mark";
import { SELECTED_ROW, SelectableIcon, selectionClick, useFileSelection } from "./selection";
import type { FileMenuEntry } from "./file-menu-items";

// One file or folder in the grid, list and details views. Each item owns its actions (one set of dialogs), its
// right-click menu and drag and drop (drag onto a folder to move it there). Rows look like the mail list's: full width,
// a hairline between rows, the accent on hover.

const DROP_RING = "z-[100] bg-primary/10 ring-2 ring-inset ring-primary/60";
/** The "⋮" button: always there on touch screens (phones and tablets alike), on hover where there is a mouse. */
const HOVER_ACTIONS =
	"shrink-0 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:transition-opacity [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:has-[[data-state=open]]:opacity-100";

/** A tap on a touch screen (not a mouse click): opens the item, as double-click does with a mouse. */
function isTouchTap(e: React.MouseEvent) {
	const type = (e.nativeEvent as PointerEvent).pointerType;
	if (type) return type === "touch" || type === "pen";
	return typeof window !== "undefined" && window.matchMedia("(hover: none)").matches;
}

function useFileDnd(file: File) {
	const { ref: dropRef, isDropTarget } = useDroppable({
		id: `droppable-${file.id}`,
		accept: "files",
		data: { id: file.id },
		collisionDetector: pointerIntersection,
	});
	const { ref: dragRef, isDragging } = useDraggable({
		id: `draggable-${file.id}`,
		type: "files",
		data: { id: file.id, parentId: file.parentId },
	});
	const folder = isFolderFile(file);
	const ref = (node: HTMLElement | null) => {
		if (folder) dropRef(node);
		dragRef(node);
	};
	return { ref, active: isDragging || isDropTarget };
}

interface ItemProps {
	file: File;
	refresh: () => void;
	modified: string;
}

/** Shared shell: actions, menu, drag and drop; `render` draws the item with them. */
function FileItem({
	file,
	refresh,
	render,
}: {
	file: File;
	refresh: () => void;
	render: (a: FileItemActions, dnd: ReturnType<typeof useFileDnd>, sel: ItemSelection) => React.ReactElement;
}) {
	const base = useFileItemActions(file);
	const dnd = useFileDnd(file);
	const selection = useFileSelection();
	const selected = !!selection?.isSelected(file.id);
	const zip = selection?.zip;
	const actions: FileItemActions = selection
		? { ...base, selected, select: () => selection.toggle(file.id), downloadZip: zip && (() => zip([file])) }
		: base;
	// While several items are selected, a selected item's menus act on all of them.
	const bulk = selected && (selection?.count ?? 0) > 1 ? selection!.menu : undefined;
	const onSelectionClick = selectionClick(selection, file);
	const sel: ItemSelection = {
		selected,
		bulk,
		onClick: e => {
			// Touch: a tap opens (double-tap is unreliable and may zoom); while selecting, a tap still toggles
			if (isTouchTap(e) && !(selection?.count ?? 0) && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
				actions.open();
				return;
			}
			onSelectionClick(e);
		},
	};
	return (
		<>
			<FileContextMenu actions={actions} refresh={refresh} entries={bulk}>
				{render(actions, dnd, sel)}
			</FileContextMenu>
			{actions.dialogs}
		</>
	);
}

interface ItemSelection {
	selected: boolean;
	bulk?: FileMenuEntry[];
	onClick: (e: React.MouseEvent) => void;
}

const PinMark = ({ on }: { on: boolean }) =>
	on ? <Star className="size-3 shrink-0 fill-amber-400 text-amber-400" aria-label="Starred" /> : null;

export function FileGridItem({ file, refresh, modified }: ItemProps) {
	return (
		<FileItem
			file={file}
			refresh={refresh}
			render={(a, dnd, sel) => (
				<div
					ref={dnd.ref}
					onDoubleClick={a.open}
					onClick={sel.onClick}
					aria-selected={sel.selected}
					className={cn(
						"group relative flex cursor-default select-none flex-col items-center gap-2 rounded-xl border border-border/60 bg-card/40 p-3 text-center transition-colors duration-150 hover:bg-accent/50",
						sel.selected && cn(SELECTED_ROW, "border-blue-500/40"),
						dnd.active && DROP_RING
					)}
				>
					<SelectableIcon file={file} icon={null} className="absolute left-2 top-2 size-4" />
					<div className={cn("absolute right-1 top-1", HOVER_ACTIONS)}>
						<FileActions actions={a} entries={sel.bulk} />
					</div>
					<FileThumb
						file={file}
						className="h-20 w-full rounded-lg"
						fallback={<div className="flex h-14 items-center [&_svg]:!size-10">{getModernFileIcon(file.mimeType, file.name)}</div>}
					/>
					<p className="flex w-full items-center justify-center gap-1 text-[13px] font-medium">
						<PinMark on={a.isPinned} />
						<span className="truncate">{file.name}</span>
						<SharedMark item={file} />
					</p>
					<p className="text-[11px] text-muted-foreground">
						{a.isFolder ? modified : `${formatFileSize(Number(file.size))} · ${modified}`}
					</p>
				</div>
			)}
		/>
	);
}

export function FileListItem({ file, refresh, modified }: ItemProps) {
	return (
		<FileItem
			file={file}
			refresh={refresh}
			render={(a, dnd, sel) => (
				<div
					ref={dnd.ref}
					onDoubleClick={a.open}
					onClick={sel.onClick}
					aria-selected={sel.selected}
					className={cn(
						"group flex h-12 select-none items-center gap-3 border-b border-border/40 px-4 transition-colors duration-150 hover:bg-accent/50 sm:h-10",
						sel.selected && SELECTED_ROW,
						dnd.active && DROP_RING
					)}
				>
					<SelectableIcon file={file} icon={getModernFileIcon(file.mimeType, file.name)} className="size-4" />
					<span className="flex min-w-0 flex-1 flex-col">
						<span className="flex min-w-0 items-center gap-1.5">
							<span className="truncate text-[13px]">{file.name}</span>
							<PinMark on={a.isPinned} />
							<SharedMark item={file} />
						</span>
						{/* Phones: the date and size go under the name. */}
						<span className="truncate text-[11px] text-muted-foreground sm:hidden">
							{a.isFolder ? modified : `${formatFileSize(Number(file.size))} · ${modified}`}
						</span>
					</span>
					<span className="hidden w-28 shrink-0 text-right text-xs text-muted-foreground sm:block">{modified}</span>
					<span className="hidden w-20 shrink-0 text-right text-xs tabular-nums text-muted-foreground sm:block">
						{a.isFolder ? "—" : formatFileSize(Number(file.size))}
					</span>
					<FileActions actions={a} entries={sel.bulk} className={HOVER_ACTIONS} />
				</div>
			)}
		/>
	);
}

const FIXED_COLUMNS = new Set(["tags", "size", "modifiedTime"]);

/**
 * Which details-table columns show at which width: on a tablet the page next to the sidebar is ~450px, so the columns
 * drop out one by one and the name keeps its room. Shared by the header (index.tsx) and the rows.
 */
const COLUMN_FROM: Record<string, string> = {
	size: "hidden md:table-cell",
	modifiedTime: "hidden lg:table-cell",
	tags: "hidden xl:table-cell",
};
export function detailsColumnClass(columnId: string) {
	if (columnId === "name") return undefined;
	return COLUMN_FROM[columnId] ?? "hidden md:table-cell";
}

/** A row of the details table (the columns come from the table definition; the actions cell is added here). */
export function FileDetailsRow({ row, refresh }: { row: Row<File>; refresh: () => void }) {
	return (
		<FileItem
			file={row.original}
			refresh={refresh}
			render={(a, dnd, sel) => (
				<TableRow
					ref={dnd.ref}
					onDoubleClick={a.open}
					onClick={sel.onClick}
					data-state={sel.selected ? "selected" : undefined}
					aria-selected={sel.selected}
					className={cn(
						"group border-b border-border/40 text-[13px] transition-colors duration-150 hover:bg-accent/50",
						sel.selected && SELECTED_ROW,
						dnd.active && DROP_RING
					)}
				>
					{row.getVisibleCells().map(cell => (
						<TableCell
							key={cell.id}
							className={cn(
								"h-10 whitespace-nowrap px-2 py-0 first:pl-4",
								detailsColumnClass(cell.column.id)
							)}
							style={{ width: FIXED_COLUMNS.has(cell.column.id) ? `${cell.column.getSize()}px` : undefined }}
						>
							{cell.column.id === "name" ? (
								<div className="flex min-w-0 items-center gap-1.5">
									{flexRender(cell.column.columnDef.cell, cell.getContext())}
									<PinMark on={a.isPinned} />
									<SharedMark item={row.original} />
								</div>
							) : (
								flexRender(cell.column.columnDef.cell, cell.getContext())
							)}
						</TableCell>
					))}
					<TableCell className="h-10 w-[50px] px-2 py-0">
						<FileActions actions={a} entries={sel.bulk} className={HOVER_ACTIONS} />
					</TableCell>
				</TableRow>
			)}
		/>
	);
}
