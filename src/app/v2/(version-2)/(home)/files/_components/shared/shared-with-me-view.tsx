import { useState } from "react";
import { format } from "date-fns";
import { CloudOff, Download, MoreVertical, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { formatFileSize } from "../../_packages/shared";
import { useSharedWithMe, type SharedWithMe } from "../../_hooks/useShares";
import { useAccountProvider } from "../providers/account-provider";
import { getModernFileIcon } from "../dashboard/file-browser";
import { FileToolbar, useFileViewMode } from "../dashboard/file-browser/file-toolbar";
import { MENU_CONTENT, MENU_ITEM } from "../dashboard/file-browser/menu-styles";
import { ServiceUnavailable } from "../service-unavailable";
import { isServiceUnavailable } from "../../_lib/service-unavailable";

// The Shared with me page: files people in the organization shared with you (from Files, and from workspace chats and
// teams), drawn like My files: the same toolbar (Refresh, grid / list / details) and rows. The one action, as before, is
// Download (double-click, the ⋮ menu or right-click). The list is the cached copy (files:shared-with-me) first, then the
// API's answer.

const when = (iso: string) => format(new Date(iso), "MMM d, yyyy");
/** The "⋮" button: always there on touch screens, on hover where there is a mouse. */
const HOVER_ACTIONS =
	"shrink-0 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:transition-opacity [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:has-[[data-state=open]]:opacity-100";

/** Touch: a tap does what a double-click does with a mouse (double-tap is unreliable and may zoom). */
function onTouchTap(run: () => void) {
	return (e: React.MouseEvent) => {
		const type = (e.nativeEvent as PointerEvent).pointerType;
		const touch = type ? type === "touch" || type === "pen" : window.matchMedia("(hover: none)").matches;
		if (touch) run();
	};
}

export function SharedWithMeView() {
	const { providerId, accountId } = useAccountProvider();
	const { list, download } = useSharedWithMe(true);
	const [mode, setMode] = useFileViewMode();
	const [refreshing, setRefreshing] = useState(false);
	const items = list.data ?? [];
	const offline = list.data !== undefined && isServiceUnavailable(list.error ?? list.failureReason);

	const refresh = async () => {
		setRefreshing(true);
		try {
			await list.refetch();
		} finally {
			setRefreshing(false);
		}
	};
	const busy = (item: SharedWithMe) => download.isPending && download.variables?.id === item.id;

	// The shares API goes through a storage account of the organization: without one there is nothing to ask.
	if (!providerId || !accountId) {
		return <Empty title="No storage yet" hint="Files shared with you appear here once your organization has storage." />;
	}

	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<FileToolbar mode={mode} onMode={setMode} onRefresh={() => void refresh()} refreshing={refreshing}>
				{offline ? (
					<span role="status" className="flex min-w-0 items-center gap-1.5 text-amber-600 dark:text-amber-400">
						<CloudOff className="h-3.5 w-3.5 shrink-0" />
						<span className="truncate">Offline: showing saved data</span>
						<button type="button" className="shrink-0 font-medium text-foreground hover:underline" onClick={() => void refresh()}>
							Try again
						</button>
					</span>
				) : (
					list.data && (
						<span className="truncate">
							{items.length} {items.length === 1 ? "item" : "items"}
						</span>
					)
				)}
			</FileToolbar>

			<div className="min-h-0 flex-1 overflow-auto pb-24">
				{list.error && !list.data ? (
					<ServiceUnavailable
						onRetry={() => void refresh()}
						{...(isServiceUnavailable(list.error) ? {} : { message: list.error.message || "We couldn't load the files shared with you." })}
					/>
				) : list.isLoading ? (
					<Skeleton />
				) : items.length === 0 ? (
					<Empty title="Nothing has been shared with you yet" hint="Files people in your organization share with you appear here" />
				) : mode === "grid" ? (
					<div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2 p-3 sm:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))]">
						{items.map(item => (
							<ItemMenu key={item.id} onDownload={() => download.mutate(item)}>
								<div
									onDoubleClick={() => download.mutate(item)}
									onClick={onTouchTap(() => download.mutate(item))}
									className="group relative flex cursor-default flex-col items-center gap-2 rounded-xl border border-border/60 bg-card/40 p-3 text-center transition-colors duration-150 hover:bg-accent/50"
								>
									<div className={cn("absolute right-1 top-1", HOVER_ACTIONS)}>
										<RowActions item={item} busy={busy(item)} onDownload={() => download.mutate(item)} />
									</div>
									<div className="flex h-14 items-center [&_svg]:!size-10">{getModernFileIcon(item.mimeType, item.name)}</div>
									<p className="w-full truncate text-[13px] font-medium">{item.name}</p>
									<p className="w-full truncate text-[11px] text-muted-foreground">
										{formatFileSize(item.size)} · {item.sharedBy}
									</p>
								</div>
							</ItemMenu>
						))}
					</div>
				) : mode === "list" ? (
					<div className="flex flex-col">
						{items.map(item => (
							<ItemMenu key={item.id} onDownload={() => download.mutate(item)}>
								<div
									onDoubleClick={() => download.mutate(item)}
									onClick={onTouchTap(() => download.mutate(item))}
									className="group flex h-12 items-center gap-3 border-b border-border/40 px-4 transition-colors duration-150 hover:bg-accent/50 sm:h-10"
								>
									<span className="shrink-0">{getModernFileIcon(item.mimeType, item.name)}</span>
									<span className="flex min-w-0 flex-1 flex-col">
										<span className="truncate text-[13px]">{item.name}</span>
										<span className="truncate text-[11px] text-muted-foreground sm:hidden">
											{formatFileSize(item.size)} · {item.sharedBy} · {when(item.createdAt)}
										</span>
									</span>
									<span className="hidden w-48 shrink-0 truncate text-right text-xs text-muted-foreground sm:block">{item.sharedBy}</span>
									<span className="hidden w-28 shrink-0 text-right text-xs text-muted-foreground sm:block">{when(item.createdAt)}</span>
									<span className="hidden w-20 shrink-0 text-right text-xs tabular-nums text-muted-foreground sm:block">
										{formatFileSize(item.size)}
									</span>
									<div className={HOVER_ACTIONS}>
										<RowActions item={item} busy={busy(item)} onDownload={() => download.mutate(item)} />
									</div>
								</div>
							</ItemMenu>
						))}
					</div>
				) : (
					<Table className="table-fixed">
						<TableHeader className="select-none bg-background">
							<TableRow className="border-b border-border/40 hover:bg-transparent">
								<TableHead className="h-9 px-2 pl-4 text-xs font-medium">Name</TableHead>
								<TableHead className="hidden h-9 px-2 text-xs font-medium lg:table-cell">Shared by</TableHead>
								<TableHead className="hidden h-9 w-[125px] px-2 text-xs font-medium md:table-cell">Date shared</TableHead>
								<TableHead className="hidden h-9 w-[125px] px-2 text-xs font-medium md:table-cell">Size</TableHead>
								<TableHead className="h-9 w-[50px] px-2" />
							</TableRow>
						</TableHeader>
						<TableBody>
							{items.map(item => (
								<ItemMenu key={item.id} onDownload={() => download.mutate(item)}>
									<TableRow
										onDoubleClick={() => download.mutate(item)}
									onClick={onTouchTap(() => download.mutate(item))}
										className="group border-b border-border/40 text-[13px] transition-colors duration-150 hover:bg-accent/50"
									>
										<TableCell className="h-10 px-2 py-0 pl-4">
											<div className="flex min-w-0 items-center gap-2.5">
												<span className="shrink-0">{getModernFileIcon(item.mimeType, item.name)}</span>
												<span className="truncate">{item.name}</span>
											</div>
										</TableCell>
										<TableCell className="hidden h-10 truncate px-2 py-0 text-xs text-muted-foreground lg:table-cell">
											{item.sharedBy}
										</TableCell>
										<TableCell className="hidden h-10 px-2 py-0 text-xs text-muted-foreground md:table-cell">
											{when(item.createdAt)}
										</TableCell>
										<TableCell className="hidden h-10 px-2 py-0 text-xs tabular-nums text-muted-foreground md:table-cell">
											{formatFileSize(item.size)}
										</TableCell>
										<TableCell className="h-10 w-[50px] px-2 py-0">
											<div className={HOVER_ACTIONS}>
												<RowActions item={item} busy={busy(item)} onDownload={() => download.mutate(item)} />
											</div>
										</TableCell>
									</TableRow>
								</ItemMenu>
							))}
						</TableBody>
					</Table>
				)}
			</div>
		</div>
	);
}

/** Right-click on an item: Download. */
function ItemMenu({ onDownload, children }: { onDownload: () => void; children: React.ReactNode }) {
	return (
		<ContextMenu>
			<ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
			<ContextMenuContent className={cn(MENU_CONTENT, "w-44 animate-in fade-in-0 zoom-in-95 duration-150")}>
				<ContextMenuItem className={MENU_ITEM} onSelect={onDownload}>
					<Download /> Download
				</ContextMenuItem>
			</ContextMenuContent>
		</ContextMenu>
	);
}

/** The "⋮" button: the same Download. */
function RowActions({ item, busy, onDownload }: { item: SharedWithMe; busy: boolean; onDownload: () => void }) {
	return (
		<div onClick={e => e.stopPropagation()}>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button
						variant="ghost"
						size="icon"
						className="size-7 rounded-lg text-muted-foreground hover:text-foreground data-[state=open]:bg-accent"
						disabled={busy}
					>
						<MoreVertical className="h-4 w-4" />
						<span className="sr-only">Actions for {item.name}</span>
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end" className={cn(MENU_CONTENT, "w-44")}>
					<DropdownMenuItem className={cn(MENU_ITEM, "cursor-pointer")} onClick={onDownload}>
						<Download /> Download
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	);
}

function Skeleton() {
	return (
		<div className="flex flex-col" aria-busy="true" aria-label="Loading shared files">
			{Array.from({ length: 6 }, (_, i) => (
				<div key={i} className="flex h-10 items-center gap-3 border-b border-border/40 px-4">
					<div className="size-4 shrink-0 animate-pulse rounded bg-muted" />
					<div className="h-3 animate-pulse rounded bg-muted" style={{ width: `${30 + ((i * 17) % 40)}%` }} />
					<div className="ml-auto hidden h-3 w-24 animate-pulse rounded bg-muted sm:block" />
				</div>
			))}
		</div>
	);
}

function Empty({ title, hint }: { title: string; hint: string }) {
	return (
		<div className="flex h-full flex-col items-center justify-center py-24 text-center">
			<div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-muted/50">
				<Users className="size-6 text-muted-foreground/40" strokeWidth={1.5} />
			</div>
			<p className="text-sm font-medium text-muted-foreground">{title}</p>
			<p className="mt-1 text-xs text-muted-foreground/50">{hint}</p>
		</div>
	);
}
