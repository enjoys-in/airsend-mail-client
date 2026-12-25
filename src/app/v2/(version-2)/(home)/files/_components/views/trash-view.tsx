import { useState } from "react";
import { format } from "date-fns";
import { purgeLabel } from "@/app/v2/(version-2)/(home)/files/_lib/drive-logic";
import { Loader2, MoreVertical, RefreshCw, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogDescription } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { formatFileSize } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { ServiceUnavailable } from "@/app/v2/(version-2)/(home)/files/_components/service-unavailable";
import { SharedMark } from "@/app/v2/(version-2)/(home)/files/_components/common/shared-mark";
import { getModernFileIcon } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/file-browser";
import { MENU_CONTENT, MENU_ITEM, MENU_ITEM_DANGER } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/file-browser/menu-styles";
import {
	FilesDialog,
	FilesDialogBody,
	FilesDialogContent,
	FilesDialogFooter,
	FilesDialogHeader,
} from "@/app/v2/(version-2)/(home)/files/_components/dialogs/files-dialog";
import {
	TRASH_RETENTION_DAYS,
	useTrash,
	useTrashActions,
	type TrashEntry,
} from "@/app/v2/(version-2)/(home)/files/_hooks/useDriveViews";
import { NotSupportedHere, ViewEmpty } from "./view-empty";

/** Trash: what was deleted, with Restore and Delete forever; Empty trash. Items go for good after 30 days. */
export function TrashView() {
	const { data, isLoading, error, refetch, isFetching, supported } = useTrash();
	const { restore, purge, empty } = useTrashActions();
	const [confirm, setConfirm] = useState<{ kind: "empty" } | { kind: "one"; entry: TrashEntry } | null>(null);

	if (!supported) return <NotSupportedHere what="Trash" />;
	if (error && !data) return <ServiceUnavailable onRetry={() => void refetch()} />;
	const items = data ?? [];

	return (
		<div className="flex h-full min-h-0 flex-col">
			<div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border/40 px-3 text-xs text-muted-foreground">
				<span className="truncate">
					Items in the trash are deleted for good after {TRASH_RETENTION_DAYS} days.
				</span>
				<div className="flex shrink-0 items-center gap-0.5">
					<Button
						variant="ghost"
						size="sm"
						className="h-7 w-7 rounded-lg px-0 text-muted-foreground"
						onClick={() => void refetch()}
						disabled={isFetching}
						title="Refresh"
					>
						<RefreshCw className={cn("size-3.5", isFetching && "animate-spin")} />
						<span className="sr-only">Refresh</span>
					</Button>
					<Button
						variant="ghost"
						size="sm"
						className="h-7 gap-1.5 rounded-lg px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
						disabled={items.length === 0 || empty.isPending}
						onClick={() => setConfirm({ kind: "empty" })}
					>
						{empty.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
						Empty trash
					</Button>
				</div>
			</div>

			<div className="h-0 min-h-0 flex-1 overflow-auto pb-5">
				{isLoading && items.length === 0 && (
					<div className="flex justify-center py-16 text-muted-foreground">
						<Loader2 className="size-5 animate-spin" />
					</div>
				)}
				{!isLoading && items.length === 0 && (
					<ViewEmpty icon={<Trash2 />} title="The trash is empty">
						Deleted files and folders stay here for {TRASH_RETENTION_DAYS} days.
					</ViewEmpty>
				)}
				<ul aria-label="Trash">
					{items.map(entry => (
						<li
							key={entry.id}
							className="group flex h-12 items-center gap-3 border-b border-border/40 px-4 transition-colors duration-150 hover:bg-accent/50"
						>
							<span className="shrink-0">
								{getModernFileIcon(entry.type === "folder" ? "folder" : (entry.mimeType ?? undefined), entry.name)}
							</span>
							<span className="flex min-w-0 flex-1 flex-col">
								<span className="flex min-w-0 items-center gap-1.5">
									<span className="truncate text-[13px]">{entry.name}</span>
									<SharedMark item={entry} />
								</span>
								<span className="truncate text-[11px] text-muted-foreground">
									Deleted {format(new Date(entry.trashedAt), "MMM d, yyyy")}
									{entry.trashedBy ? ` by ${entry.trashedBy}` : ""} · {purgeLabel(entry.purgeAt)}
								</span>
							</span>
							<span className="hidden w-20 shrink-0 text-right text-xs tabular-nums text-muted-foreground sm:block">
								{entry.type === "folder" ? "—" : formatFileSize(Number(entry.size))}
							</span>
							<Button
								variant="ghost"
								size="sm"
								className="hidden h-7 gap-1.5 rounded-lg px-2 text-xs sm:inline-flex"
								onClick={() => restore.mutate(entry)}
							>
								<RotateCcw className="size-3.5" />
								Restore
							</Button>
							<DropdownMenu>
								<DropdownMenuTrigger asChild>
									<Button variant="ghost" size="icon" className="size-7 shrink-0 rounded-lg text-muted-foreground">
										<MoreVertical className="size-4" />
										<span className="sr-only">Actions for {entry.name}</span>
									</Button>
								</DropdownMenuTrigger>
								<DropdownMenuContent align="end" className={MENU_CONTENT}>
									<DropdownMenuItem className={cn(MENU_ITEM, "cursor-pointer")} onClick={() => restore.mutate(entry)}>
										<RotateCcw /> Restore
									</DropdownMenuItem>
									<DropdownMenuItem
										className={cn(MENU_ITEM, MENU_ITEM_DANGER, "cursor-pointer")}
										onClick={() => setConfirm({ kind: "one", entry })}
									>
										<Trash2 /> Delete forever
									</DropdownMenuItem>
								</DropdownMenuContent>
							</DropdownMenu>
						</li>
					))}
				</ul>
			</div>

			<FilesDialog open={!!confirm} onOpenChange={open => !open && setConfirm(null)}>
				<FilesDialogContent size="md">
					<FilesDialogHeader
						icon={<Trash2 className="text-destructive" />}
						title={confirm?.kind === "empty" ? "Empty trash?" : "Delete forever?"}
					/>
					<FilesDialogBody>
						<DialogDescription className="text-sm">
							{confirm?.kind === "empty"
								? `All ${items.length === 1 ? "item" : `${items.length} items`} in the trash will be deleted for good. This can't be undone.`
								: confirm?.kind === "one"
									? `"${confirm.entry.name}" will be deleted for good. This can't be undone.`
									: null}
						</DialogDescription>
					</FilesDialogBody>
					<FilesDialogFooter>
						<Button variant="outline" onClick={() => setConfirm(null)}>
							Cancel
						</Button>
						<Button
							variant="destructive"
							onClick={() => {
								if (confirm?.kind === "empty") empty.mutate();
								else if (confirm?.kind === "one") purge.mutate(confirm.entry);
								setConfirm(null);
							}}
						>
							{confirm?.kind === "empty" ? "Empty trash" : "Delete forever"}
						</Button>
					</FilesDialogFooter>
				</FilesDialogContent>
			</FilesDialog>
		</div>
	);
}
