import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LayoutGrid, List, RefreshCw, Rows3, Users } from "lucide-react";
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
}

const TOOL = "h-7 gap-1.5 rounded-lg px-2 text-xs text-muted-foreground hover:text-foreground";

export function FileToolbar({ mode, onMode, onRefresh, refreshing, onSharedWithMe, children }: FileToolbarProps) {
	return (
		<div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border/40 bg-background px-3">
			<div className="flex min-w-0 flex-1 items-center gap-2 text-xs text-muted-foreground">{children}</div>
			<div className="flex shrink-0 items-center gap-0.5">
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
