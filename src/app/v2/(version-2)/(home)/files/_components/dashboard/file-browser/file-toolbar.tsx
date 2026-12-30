import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ArrowDown, ArrowUp, ArrowUpDown, Check, Filter, LayoutGrid, List, MoreHorizontal, RefreshCw, Rows3, Users } from "lucide-react";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FILTER_GROUPS, SORT_LABEL, type SortBy, type SortOrder } from "../../../_lib/file-types";
import { MENU_CONTENT, MENU_ITEM, MENU_SEPARATOR } from "./menu-styles";
import { useState, type ReactNode } from "react";

// The bar under the header, like the mail list's toolbar: what is shown on the left; "Shared with me", Refresh and the
// view switch (grid / list / details, remembered per browser) on the right.

export type FileViewMode = "grid" | "list" | "details";

const KEY = "files:view-mode";
const MODES: { mode: FileViewMode; label: string; icon: typeof List }[] = [
	{ mode: "grid", label: "Grid", icon: LayoutGrid },
	{ mode: "list", label: "List", icon: List },
	{ mode: "details", label: "Details", icon: Rows3 },
];

function readMode(): FileViewMode {
	try {
		const saved = window.localStorage.getItem(KEY);
		return MODES.some(m => m.mode === saved) ? (saved as FileViewMode) : "details";
	} catch {
		return "details";
	}
}

export function useFileViewMode() {
	const [mode, setMode] = useState<FileViewMode>(readMode);
	const change = (next: FileViewMode) => {
		setMode(next);
		try {
			window.localStorage.setItem(KEY, next);
		} catch {
			// private mode: the choice just isn't remembered
		}
	};
	return [mode, change] as const;
}

interface FileToolbarProps {
	mode: FileViewMode;
	onMode: (mode: FileViewMode) => void;
	onRefresh: () => void;
	refreshing: boolean;
	/** Leave out where the toolbar is on the Shared with me page itself. */
	onSharedWithMe?: () => void;
	/** Left side: the item count, or the offline hint. */
	children?: ReactNode;
	/** Sort and type filter (left out where the list has its own order). */
	sort?: SortOrder;
	onSort?: (sort: SortOrder) => void;
	typeFilter?: string;
	onTypeFilter?: (type: string) => void;
	/** The "⋯" menu with this folder's actions (see ToolbarMoreMenu) */
	more?: ReactNode;
}

const TOOL = "h-7 gap-1.5 rounded-lg px-2 text-xs text-muted-foreground hover:text-foreground";

export function FileToolbar({
	mode,
	onMode,
	onRefresh,
	refreshing,
	onSharedWithMe,
	children,
	sort,
	onSort,
	typeFilter,
	onTypeFilter,
	more,
}: FileToolbarProps) {
	return (
		<div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border/40 bg-background px-3">
			<div className="flex min-w-0 flex-1 items-center gap-2 text-xs text-muted-foreground">{children}</div>
			<div className="flex shrink-0 items-center gap-0.5">
				{onTypeFilter && <TypeFilterMenu value={typeFilter ?? ""} onChange={onTypeFilter} />}
				{sort && onSort && <SortMenu sort={sort} onSort={onSort} />}
				{onSharedWithMe && (
					<Button variant="ghost" size="sm" className={TOOL} onClick={onSharedWithMe} title="Shared with me">
						<Users className="h-3.5 w-3.5" />
						<span className="hidden sm:inline">Shared with me</span>
					</Button>
				)}
				<Button
					variant="ghost"
					size="sm"
					className={cn(TOOL, "w-7 px-0")}
					onClick={onRefresh}
					title="Refresh"
					disabled={refreshing}
				>
					<RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
					<span className="sr-only">Refresh</span>
				</Button>
				{more}
				<div className="ml-1 flex rounded-lg border border-border/60 p-0.5" role="group" aria-label="View">
					{MODES.map(({ mode: m, label, icon: Icon }) => (
						<button
							key={m}
							type="button"
							onClick={() => onMode(m)}
							title={label}
							aria-pressed={m === mode}
							className={cn(
								"flex size-6 items-center justify-center rounded-md transition-colors",
								m === mode ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground"
							)}
						>
							<Icon className="h-3.5 w-3.5" />
							<span className="sr-only">{label}</span>
						</button>
					))}
				</div>
			</div>
		</div>
	);
}

const SORTS: SortBy[] = ["name", "modified", "size", "type"];

/** Sort by name, last modified, size or type; the same choice again flips the direction. Folders stay first. */
function SortMenu({ sort, onSort }: { sort: SortOrder; onSort: (sort: SortOrder) => void }) {
	const Arrow = sort.desc ? ArrowDown : ArrowUp;
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button variant="ghost" size="sm" className={TOOL} title={`Sorted by ${SORT_LABEL[sort.by].toLowerCase()}`}>
					<ArrowUpDown className="h-3.5 w-3.5" />
					<span className="hidden md:inline">{SORT_LABEL[sort.by]}</span>
					<span className="sr-only md:hidden">Sort</span>
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className={cn(MENU_CONTENT, "w-48")}>
				<DropdownMenuLabel className="px-2.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">Sort by</DropdownMenuLabel>
				{SORTS.map(by => (
					<DropdownMenuItem
						key={by}
						className={cn(MENU_ITEM, "cursor-pointer")}
						onClick={() => onSort({ by, desc: by === sort.by ? !sort.desc : by === "modified" || by === "size" })}
					>
						{by === sort.by ? <Arrow /> : <span className="size-4" />}
						{SORT_LABEL[by]}
					</DropdownMenuItem>
				))}
				<DropdownMenuSeparator className={MENU_SEPARATOR} />
				<DropdownMenuItem className={cn(MENU_ITEM, "cursor-pointer")} onClick={() => onSort({ ...sort, desc: false })}>
					{!sort.desc ? <Check /> : <span className="size-4" />}
					Ascending
				</DropdownMenuItem>
				<DropdownMenuItem className={cn(MENU_ITEM, "cursor-pointer")} onClick={() => onSort({ ...sort, desc: true })}>
					{sort.desc ? <Check /> : <span className="size-4" />}
					Descending
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

function TypeFilterMenu({ value, onChange }: { value: string; onChange: (type: string) => void }) {
	const current = FILTER_GROUPS.find(g => g.group === value)?.label ?? (value === "media" ? "Media" : "");
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button
					variant="ghost"
					size="sm"
					className={cn(TOOL, value && "bg-accent text-foreground")}
					title={current ? `Showing ${current.toLowerCase()}` : "Filter by type"}
				>
					<Filter className="h-3.5 w-3.5" />
					<span className="hidden md:inline">{current || "Type"}</span>
					<span className="sr-only md:hidden">Type</span>
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className={cn(MENU_CONTENT, "w-48")}>
				<DropdownMenuItem className={cn(MENU_ITEM, "cursor-pointer")} onClick={() => onChange("")}>
					{!value ? <Check /> : <span className="size-4" />}
					All types
				</DropdownMenuItem>
				<DropdownMenuSeparator className={MENU_SEPARATOR} />
				{FILTER_GROUPS.map(({ group, label }) => (
					<DropdownMenuItem key={group} className={cn(MENU_ITEM, "cursor-pointer")} onClick={() => onChange(group)}>
						{value === group ? <Check /> : <span className="size-4" />}
						{label}
					</DropdownMenuItem>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

export interface ToolbarMoreEntry {
	label: string;
	icon: typeof List;
	run: () => void;
}

/**
 * "⋯" in the toolbar: the folder's actions that are otherwise only in the right-click menu on empty space, which
 * touch screens can barely reach (a long-press on empty space, rare in a full list). Nothing when there are none.
 */
export function ToolbarMoreMenu({ entries }: { entries: ToolbarMoreEntry[] }) {
	if (!entries.length) return null;
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button variant="ghost" size="sm" className={cn(TOOL, "w-7 px-0")} title="More" aria-label="More folder actions">
					<MoreHorizontal className="h-3.5 w-3.5" />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className={cn(MENU_CONTENT, "w-56")}>
				{entries.map(({ label, icon: Icon, run }) => (
					<DropdownMenuItem key={label} className={MENU_ITEM} onSelect={run}>
						<Icon className="h-3.5 w-3.5" />
						{label}
					</DropdownMenuItem>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
