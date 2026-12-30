import { ServiceUnavailable } from "../../service-unavailable";
import { isServiceUnavailable } from "../../../_lib/service-unavailable";
import { isGoogleClientInvalid, isReconnectRequired } from "../../../_hooks/useGoogleDrive";
import { ReconnectStorage } from "../../reconnect-storage";
import {
	Archive,
	ChevronDown,
	ChevronUp,
	CloudOff,
	Code,
	FolderOpen,
	FolderPlus,
	FileIcon,
	FileSpreadsheet,
	FileArchive,
	FileText,
	Folder,
	ImageIcon,
	ImagePlus,
	Music,
	Presentation,
	Upload,
	Video,
} from "lucide-react";
import {
	createColumnHelper,
	flexRender,
	getCoreRowModel,
	useReactTable,
	type SortingState,
} from "@tanstack/react-table";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DownloadProvider } from "../../providers/download-provider";
import { useDashboardSearch, useFilesNavigate } from "../../../_lib/files-nav";
import DragNDropUploader from "./drag-n-drop-uploader";
import { useCallback, useMemo, useState, type JSX } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { formatFileSize } from "../../../_packages/shared";
import { PdfIcon } from "../../icons";
import { detailsColumnClass, FileDetailsRow, FileGridItem, FileListItem } from "./file-items";
import { EmptyAreaContextMenu } from "./file-context-menu";
import { FileToolbar, ToolbarMoreMenu, useFileViewMode, type ToolbarMoreEntry } from "./file-toolbar";
import type { File } from "../../../_packages/shared";
import { useTags } from "../../../_hooks/useTags";
import { FileTags } from "./file-tags";
import { useNewActions } from "../../new-actions";
import { FileSelectionProvider, SelectableIcon, SelectionBar, useFileSelection } from "./selection";
import { useZipDownload } from "../../../_hooks/useZipDownload";
import { matchesGroup, sortFiles, type SortBy } from "../../../_lib/file-types";
import { useListPrefs } from "../../../_lib/list-prefs";
import { isFolderItem } from "../../../_lib/drive-walk";
import { FileViewer } from "../../viewer/file-viewer";
import { useBreadcrumbPath } from "../../../_hooks/useBreadcrumb";
import { useMissingThumbnails } from "../../../_hooks/useMissingThumbnails";
import { format } from "date-fns";

// Utility function for date formatting
const formatDate = (dateString: string | null): string => {
	if (!dateString) return "—";

	const date = new Date(dateString);
	const now = new Date();
	const diffInMs = now.getTime() - date.getTime();
	const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
	const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));

	// Less than 1 hour: show minutes
	if (diffInHours < 1) {
		if (diffInMinutes < 1) {
			return "just now";
		}
		return `${diffInMinutes} min ago`;
	}

	// Less than 24 hours: show hours
	if (diffInHours < 24) {
		return `${diffInHours} hour${diffInHours === 1 ? "" : "s"} ago`;
	}

	// 24 hours or more: show full date
	return format(date, "MMM d, yyyy");
};

interface FileTableProps {
	files: File[];
	isLoading: boolean;
	refetch: () => void;
	error: Error | null;
	/** The files service can't be reached, but the folder's saved list is on screen. */
	offline?: boolean;
	/** A list that is not one folder (Recent, Starred, search results): no uploads or New here. */
	list?: ListMode;
}

export interface ListMode {
	/** Tells this list's selection apart from the others'. */
	key: string;
	empty: React.ReactNode;
	/** The toolbar's left side instead of the count. */
	label?: React.ReactNode;
	/** Keep the given order (Recent: newest first) instead of the remembered sort. */
	keepOrder?: boolean;
}

const columnHelper = createColumnHelper<File>();

const SORT_HEADER =
	"h-8 w-full justify-start gap-1 px-0 text-left text-xs font-medium text-muted-foreground hover:bg-transparent hover:text-foreground";

export function FileTable({ files, isLoading, refetch, error, offline = false, list }: FileTableProps) {
	const { tags } = useTags(files[0]?.parentId);
	const searchParams = useDashboardSearch();
	const [mode, setMode] = useFileViewMode();
	const [refreshing, setRefreshing] = useState(false);
	const navigate = useFilesNavigate();

	/** Reloads only this folder's list (not the page). */
	const refresh = async () => {
		setRefreshing(true);
		try {
			await refetch();
		} finally {
			setRefreshing(false);
		}
	};

	const safeFiles = useMemo(() => {
		if (isLoading || !files || !Array.isArray(files)) {
			return [];
		}
		return files;
	}, [files, isLoading]);

	// The type filter: a link's ?type= wins, else the remembered choice. Then the remembered sort, folders first.
	const [prefs, setPrefs] = useListPrefs();
	const typeFilter = searchParams.type ?? prefs.type;
	const visibleFiles = useMemo(
		() => {
			const shown = safeFiles.filter(file => matchesGroup(file, typeFilter || undefined));
			return list?.keepOrder ? shown : sortFiles(shown, prefs.sort);
		},
		[safeFiles, typeFilter, prefs.sort, list?.keepOrder]
	);
	const setTypeFilter = (type: string) => {
		setPrefs({ type });
		if (searchParams.type !== undefined) void navigate({ to: ".", search: { ...searchParams, type: undefined } });
	};
	// The details table's headers sort too: its state is the remembered order.
	const sortColumn = COLUMN_OF[prefs.sort.by];
	const sorting: SortingState = sortColumn ? [{ id: sortColumn, desc: prefs.sort.desc }] : [];
	const setSorting = (updater: SortingState | ((old: SortingState) => SortingState)) => {
		const next = typeof updater === "function" ? updater(sorting) : updater;
		const first = next[0];
		const by = first ? SORT_OF[first.id] : undefined;
		setPrefs({ sort: by ? { by, desc: first.desc } : { by: "name", desc: false } });
	};

	const columns = useMemo(
		() => [
			columnHelper.accessor("name", {
				header: ({ column }) => (
					<Button
						variant="ghost"
						onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
						className={SORT_HEADER}
					>
						Name
						<span className="w-4">
							{column.getIsSorted() === "asc" && <ChevronUp className="size-3.5" />}
							{column.getIsSorted() === "desc" && <ChevronDown className="size-3.5" />}
						</span>
					</Button>
				),
				cell: ({ getValue, row }) => (
					<div className="flex min-w-0 items-center gap-2.5">
						<SelectableIcon file={row.original} icon={getModernFileIcon(row.original.mimeType, row.original.name)} className="size-4" />
						<span className="truncate">{getValue()}</span>
					</div>
				),
			}),

			columnHelper.accessor("modifiedTime", {
				header: ({ column }) => (
					<Button
						variant="ghost"
						onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
						className={SORT_HEADER}
					>
						Date Modified
						<span className="w-4">
							{column.getIsSorted() === "asc" && <ChevronUp className="size-3.5" />}
							{column.getIsSorted() === "desc" && <ChevronDown className="size-3.5" />}
						</span>
					</Button>
				),
				cell: ({ getValue }) => <div className="text-xs text-muted-foreground">{formatDate(getValue())}</div>,
				sortingFn: (rowA, rowB) => {
					const a = rowA.original.modifiedTime;
					const b = rowB.original.modifiedTime;
					if (!a && !b) return 0;
					if (!a) return 1;
					if (!b) return -1;
					return new Date(a).getTime() - new Date(b).getTime();
				},
				size: 125,
				maxSize: 125,
				minSize: 125,
			}),

			// columnHelper.display({
			// 	id: "owner",
			// 	header: ({ column }) => (
			// 		<Button
			// 			variant="ghost"
			// 			onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
			// 			className="h-8 w-full justify-start px-0 text-left text-neutral-500 hover:text-neutral-300 has-[>svg]:px-0 dark:hover:bg-transparent"
			// 		>
			// 			Owner
			// 			<div className="w-6">
			// 				{column.getIsSorted() === "asc" && <ChevronUp className="w-6" />}
			// 				{column.getIsSorted() === "desc" && <ChevronDown className="w-6" />}
			// 			</div>
			// 		</Button>
			// 	),
			// 	cell: () => <div className="text-neutral-600 dark:text-neutral-400">You</div>,
			// }),

			columnHelper.accessor("size", {
				header: ({ column }) => (
					<Button
						variant="ghost"
						onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
						className={SORT_HEADER}
					>
						Size
						<span className="w-4">
							{column.getIsSorted() === "asc" && <ChevronUp className="size-3.5" />}
							{column.getIsSorted() === "desc" && <ChevronDown className="size-3.5" />}
						</span>
					</Button>
				),
				cell: ({ getValue }) => <div className="text-xs tabular-nums text-muted-foreground">{formatFileSize(Number(getValue()))}</div>,
				size: 125,
				maxSize: 125,
				minSize: 125,
			}),

			columnHelper.accessor("tags", {
				header: ({ column }) => (
					<Button
						variant="ghost"
						onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
						className={SORT_HEADER}
					>
						Tags
						<span className="w-4">
							{column.getIsSorted() === "asc" && <ChevronUp className="size-3.5" />}
							{column.getIsSorted() === "desc" && <ChevronDown className="size-3.5" />}
						</span>
					</Button>
				),
				cell: ({ row }) => <FileTags file={row.original} availableTags={tags} refetch={refetch} />,
				size: 150,
				maxSize: 150,
				minSize: 150,
			}),

		],
		[refetch, tags]
	);

	const table = useReactTable({
		data: visibleFiles,
		columns,
		state: {
			sorting,
		},
		// Sorted above (sortFiles: folders first, the remembered order).
		manualSorting: true,
		onSortingChange: setSorting,
		getCoreRowModel: getCoreRowModel(),
	});

	const rows = table.getRowModel().rows;
	const ordered = useMemo(() => rows.map(r => r.original), [rows]);
	const viewable = useMemo(() => ordered.filter(f => !isFolderItem(f)), [ordered]);
	// The open folder, for "Download folder as ZIP" and the name of a ZIP of several items.
	const folderId = searchParams.folderId ?? "root";
	const { data: crumbs } = useBreadcrumbPath(searchParams.folderId || "");
	const folderName = folderId === "root" ? "My files" : (crumbs?.find(c => c.id === folderId)?.name ?? "Folder");
	const currentFolder = { id: folderId, name: folderName, type: "folder", mimeType: "folder" } as File;
	const when = (f: File) => formatDate(f.modifiedTime);

	return (
		<DownloadProvider>
			<ZipSelectionProvider rows={ordered} folderId={list?.key ?? searchParams.folderId ?? "root"} where={folderName}>
				<div className="relative flex h-full w-full flex-col justify-start">
					<ToolbarOrSelection>
						<FileToolbar
							mode={mode}
							onMode={setMode}
							onRefresh={() => void refresh()}
							refreshing={refreshing}
							onSharedWithMe={() => navigate({ to: "/shared" })}
							sort={prefs.sort}
							onSort={list?.keepOrder ? undefined : sort => setPrefs({ sort })}
							typeFilter={typeFilter}
							onTypeFilter={setTypeFilter}
							more={<FolderMoreMenu folder={rows.length > 0 && !list ? currentFolder : undefined} />}
						>
							{offline && !error ? (
								<span role="status" className="flex min-w-0 items-center gap-1.5 text-amber-600 dark:text-amber-400">
									<CloudOff className="h-3.5 w-3.5 shrink-0" />
									<span className="truncate">Offline: showing saved data</span>
									<button type="button" className="shrink-0 font-medium text-foreground hover:underline" onClick={() => void refresh()}>
										Try again
									</button>
								</span>
							) : (
								!isLoading &&
								!error && (
									<span className="truncate">
										{list?.label}
										{list?.label ? " · " : ""}
										{rows.length} {rows.length === 1 ? "item" : "items"}
									</span>
								)
							)}
						</FileToolbar>
					</ToolbarOrSelection>
					{error && isReconnectRequired(error) ? (
						<ReconnectStorage clientInvalid={isGoogleClientInvalid(error)} />
					) : error ? (
						<ServiceUnavailable
							onRetry={refetch}
							{...(isServiceUnavailable(error) ? {} : { message: "We couldn't load this folder. Please try again." })}
						/>
					) : (
						<MaybeUploader enabled={!list}>
							<FolderContextMenu
								refresh={() => void refresh()}
								folder={rows.length > 0 && !list ? currentFolder : undefined}
								newEntries={!list}
							>
								{/* h-0 is required to make the view scrollable */}
								<div className="h-0 min-h-full w-full overflow-auto pb-24">
									{isLoading && <FileListSkeleton />}
									{!isLoading && rows.length === 0 && (list && !typeFilter ? list.empty : <EmptyFolder filtered={!!typeFilter} onClearFilter={() => setTypeFilter("")} />)}
									{mode === "grid" && rows.length > 0 && (
										<div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2 p-3 sm:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))]">
											{rows.map(r => (
												<FileGridItem key={r.id} file={r.original} refresh={() => void refresh()} modified={when(r.original)} />
											))}
										</div>
									)}
									{mode === "list" && rows.length > 0 && (
										<div className="flex flex-col">
											{rows.map(r => (
												<FileListItem key={r.id} file={r.original} refresh={() => void refresh()} modified={when(r.original)} />
											))}
										</div>
									)}
									{mode === "details" && rows.length > 0 && (
										<Table className="table-fixed">
											<TableHeader className="sticky top-0 z-10 select-none bg-background">
												{table.getHeaderGroups().map(headerGroup => (
													<TableRow key={headerGroup.id} className="border-b border-border/40 select-none hover:bg-transparent">
														{headerGroup.headers.map(header => (
															<TableHead
																key={header.id}
																className={cn(
																	"h-9 whitespace-nowrap px-2 select-none first:pl-4",
																	detailsColumnClass(header.id)
																)}
																style={{ width: FIXED_HEADERS.has(header.id) ? `${header.getSize()}px` : undefined }}
															>
																{header.isPlaceholder
																	? null
																	: flexRender(header.column.columnDef.header, header.getContext())}
															</TableHead>
														))}
														<TableHead className="h-9 w-[50px] px-2" />
													</TableRow>
												))}
											</TableHeader>
											<TableBody className="select-none">
												{rows.map(row => (
													<FileDetailsRow key={row.id} row={row} refresh={() => void refresh()} />
												))}
											</TableBody>
										</Table>
									)}
								</div>
							</FolderContextMenu>
						</MaybeUploader>
					)}
				</div>
				{/* ?id=: the viewer, over this list (previous / next go through its files). */}
				<FileViewer files={viewable} />
			</ZipSelectionProvider>
		</DownloadProvider>
	);
}

/** The selection, with Download as ZIP (the ZIP progress is in this list's download panel). */
function ZipSelectionProvider({ rows, folderId, where, children }: { rows: File[]; folderId: string; where: string; children: React.ReactNode }) {
	const zip = useZipDownload();
	const onZip = useCallback((files: File[]) => void zip(files, where), [zip, where]);
	return (
		<FileSelectionProvider rows={rows} folderId={folderId} onZip={onZip}>
			{children}
		</FileSelectionProvider>
	);
}

/** Right-click on empty space, with this folder's Download as ZIP (and, on S3, Generate missing thumbnails). */
function FolderContextMenu({
	refresh,
	folder,
	newEntries,
	children,
}: {
	refresh: () => void;
	folder?: File;
	newEntries: boolean;
	children: React.ReactNode;
}) {
	const zip = useFileSelection()?.zip;
	const thumbnails = useMissingThumbnails();
	return (
		<EmptyAreaContextMenu
			refresh={refresh}
			newEntries={newEntries}
			onZipFolder={zip && folder ? () => zip([folder]) : undefined}
			onMakeThumbnails={thumbnails.available && folder ? () => void thumbnails.run(folder.id) : undefined}
		>
			{children}
		</EmptyAreaContextMenu>
	);
}

/** The toolbar's "⋯": the same folder actions as the right-click menu on empty space (the touch way to them). */
function FolderMoreMenu({ folder }: { folder?: File }) {
	const zip = useFileSelection()?.zip;
	const thumbnails = useMissingThumbnails();
	const entries: ToolbarMoreEntry[] = [];
	if (zip && folder) entries.push({ label: "Download folder as ZIP", icon: FileArchive, run: () => zip([folder]) });
	if (thumbnails.available && folder)
		entries.push({ label: "Generate missing thumbnails", icon: ImagePlus, run: () => void thumbnails.run(folder.id) });
	return <ToolbarMoreMenu entries={entries} />;
}

/** Drop to upload: in a folder, not in a list of several folders' files. */
function MaybeUploader({ enabled, children }: { enabled: boolean; children: React.ReactNode }) {
	return enabled ? <DragNDropUploader>{children}</DragNDropUploader> : <div className="relative flex min-h-0 flex-1">{children}</div>;
}

/** The toolbar, or the selection bar while something is selected. */
function ToolbarOrSelection({ children }: { children: React.ReactNode }) {
	const selection = useFileSelection();
	if (selection && selection.count > 0) return <SelectionBar />;
	return <>{children}</>;
}

const FIXED_HEADERS = new Set(["tags", "size", "modifiedTime"]);
const COLUMN_OF: Partial<Record<SortBy, string>> = { name: "name", modified: "modifiedTime", size: "size" };
const SORT_OF: Record<string, SortBy | undefined> = { name: "name", modifiedTime: "modified", size: "size" };

/** While a folder with nothing saved loads: rows shaped like the list, as the mail list does. */
function FileListSkeleton() {
	return (
		<div className="flex flex-col" aria-busy="true" aria-label="Loading files">
			{Array.from({ length: 8 }, (_, i) => (
				<div key={i} className="flex h-10 items-center gap-3 border-b border-border/40 px-4">
					<div className="size-4 shrink-0 animate-pulse rounded bg-muted" />
					<div className="h-3 animate-pulse rounded bg-muted" style={{ width: `${30 + ((i * 17) % 40)}%` }} />
					<div className="ml-auto hidden h-3 w-16 animate-pulse rounded bg-muted sm:block" />
				</div>
			))}
		</div>
	);
}

function EmptyFolder({ filtered, onClearFilter }: { filtered: boolean; onClearFilter: () => void }) {
	const newActions = useNewActions();
	return (
		<div className="flex h-full flex-col items-center justify-center px-4 py-24 text-center">
			<div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-muted/50">
				<FolderOpen className="size-6 text-muted-foreground/40" strokeWidth={1.5} />
			</div>
			<p className="text-sm font-medium text-muted-foreground">
				{filtered ? "Nothing of this type here" : "This folder is empty"}
			</p>
			{filtered ? (
				<button type="button" className="mt-1 text-xs font-medium text-foreground hover:underline" onClick={onClearFilter}>
					Show all types
				</button>
			) : (
				<p className="mt-1 text-xs text-muted-foreground/50">Drop files here, or upload files or create a folder</p>
			)}
			{newActions && !filtered && (
				<div className="mt-4 flex flex-wrap items-center justify-center gap-2">
					<Button size="sm" className="h-8 gap-1.5 rounded-lg text-xs" onClick={() => newActions.open("upload-files")}>
						<Upload className="size-3.5" />
						Upload files
					</Button>
					<Button
						size="sm"
						variant="outline"
						className="h-8 gap-1.5 rounded-lg text-xs"
						onClick={() => newActions.open("create-folder")}
					>
						<FolderPlus className="size-3.5" />
						New folder
					</Button>
				</div>
			)}
		</div>
	);
}


/**
 * Get modern Lucide React icon for file type
 */
export function getModernFileIcon(mimeType?: string, filename?: string) {
	if (!mimeType) {
		if (filename) {
			const ext = filename.split(".").pop()?.toLowerCase();
			return getIconByExtension(ext || "");
		}
		return <FileText className="h-4 w-4 text-blue-500" />;
	}

	// Folder
	if (mimeType.includes("folder")) {
		return <Folder className="h-4 w-4 text-blue-500" />;
	}

	// Images
	if (mimeType.startsWith("image/")) {
		return <ImageIcon className="h-4 w-4 text-green-500" />;
	}

	// Videos
	if (mimeType.startsWith("video/")) {
		return <Video className="h-4 w-4 text-red-500" />;
	}

	// Audio
	if (mimeType.startsWith("audio/")) {
		return <Music className="h-4 w-4 text-purple-500" />;
	}

	// Archive files
	if (isArchiveFile(mimeType)) {
		return <Archive className="h-4 w-4 text-yellow-600" />;
	}

	// Code files
	if (isCodeFile(mimeType, filename)) {
		return <Code className="h-4 w-4 text-green-600" />;
	}

	// Office documents
	if (isOfficeFile(mimeType)) {
		return <FileText className="h-4 w-4 text-blue-500" />;
	}

	// PDF
	if (mimeType === "application/pdf") {
		return <PdfIcon className="h-4 w-4" />;
	}

	// Text files
	if (mimeType.startsWith("text/")) {
		return <FileText className="h-4 w-4 text-muted-foreground" />;
	}

	// Default
	return <FileIcon className="h-4 w-4 text-muted-foreground" />;
}

/**
 * Get icon by file extension (fallback method)
 */
function getIconByExtension(extension: string) {
	const iconMap: Record<string, JSX.Element> = {
		// Images
		jpg: <ImageIcon className="h-4 w-4 text-green-500" />,
		jpeg: <ImageIcon className="h-4 w-4 text-green-500" />,
		png: <ImageIcon className="h-4 w-4 text-green-500" />,
		gif: <ImageIcon className="h-4 w-4 text-green-500" />,
		svg: <ImageIcon className="h-4 w-4 text-green-500" />,
		webp: <ImageIcon className="h-4 w-4 text-green-500" />,
		// Videos
		mp4: <Video className="h-4 w-4 text-red-500" />,
		avi: <Video className="h-4 w-4 text-red-500" />,
		mov: <Video className="h-4 w-4 text-red-500" />,
		mkv: <Video className="h-4 w-4 text-red-500" />,
		webm: <Video className="h-4 w-4 text-red-500" />,
		// Audio
		mp3: <Music className="h-4 w-4 text-purple-500" />,
		wav: <Music className="h-4 w-4 text-purple-500" />,
		flac: <Music className="h-4 w-4 text-purple-500" />,
		aac: <Music className="h-4 w-4 text-purple-500" />,
		// Documents
		pdf: <PdfIcon className="h-4 w-4" />,
		doc: <FileText className="h-4 w-4 text-blue-500" />,
		docx: <FileText className="h-4 w-4 text-blue-500" />,
		txt: <FileText className="h-4 w-4 text-muted-foreground" />,
		// Spreadsheets
		xls: <FileSpreadsheet className="h-4 w-4 text-green-600" />,
		xlsx: <FileSpreadsheet className="h-4 w-4 text-green-600" />,
		csv: <FileSpreadsheet className="h-4 w-4 text-green-600" />,
		// Presentations
		ppt: <Presentation className="h-4 w-4 text-orange-500" />,
		pptx: <Presentation className="h-4 w-4 text-orange-500" />,
		// Code
		js: <Code className="h-4 w-4 text-yellow-500" />,
		ts: <Code className="h-4 w-4 text-blue-600" />,
		jsx: <Code className="h-4 w-4 text-cyan-500" />,
		tsx: <Code className="h-4 w-4 text-cyan-600" />,
		html: <Code className="h-4 w-4 text-orange-600" />,
		css: <Code className="h-4 w-4 text-blue-400" />,
		py: <Code className="h-4 w-4 text-yellow-600" />,
		java: <Code className="h-4 w-4 text-red-600" />,
		cpp: <Code className="h-4 w-4 text-blue-700" />,
		c: <Code className="h-4 w-4 text-blue-700" />,
		// Archives
		zip: <Archive className="h-4 w-4 text-yellow-600" />,
		rar: <Archive className="h-4 w-4 text-yellow-600" />,
		"7z": <Archive className="h-4 w-4 text-yellow-600" />,
		tar: <Archive className="h-4 w-4 text-yellow-600" />,
		gz: <Archive className="h-4 w-4 text-yellow-600" />,
	};

	return iconMap[extension] || <FileIcon className="h-4 w-4 text-muted-foreground" />;
}

// Helper functions for file type detection
function isCodeFile(mimeType: string, filename?: string): boolean {
	const codeTypes = [
		"text/javascript",
		"application/javascript",
		"text/html",
		"text/css",
		"application/json",
		"text/xml",
		"application/xml",
	];

	if (codeTypes.includes(mimeType)) {
		return true;
	}

	if (filename) {
		const ext = filename.split(".").pop()?.toLowerCase();
		const codeExtensions = [
			"js",
			"ts",
			"jsx",
			"tsx",
			"html",
			"css",
			"json",
			"xml",
			"py",
			"java",
			"cpp",
			"c",
			"cs",
			"php",
			"rb",
			"go",
			"rs",
			"swift",
			"kt",
			"dart",
		];
		return codeExtensions.includes(ext || "");
	}

	return false;
}

function isOfficeFile(mimeType: string): boolean {
	const officeTypes = [
		"application/msword",
		"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
		"application/vnd.ms-excel",
		"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
		"application/vnd.ms-powerpoint",
		"application/vnd.openxmlformats-officedocument.presentationml.presentation",
	];
	return officeTypes.includes(mimeType);
}

function isArchiveFile(mimeType: string): boolean {
	const archiveTypes = [
		"application/zip",
		"application/x-rar-compressed",
		"application/x-7z-compressed",
		"application/x-tar",
		"application/gzip",
	];
	return archiveTypes.includes(mimeType);
}
