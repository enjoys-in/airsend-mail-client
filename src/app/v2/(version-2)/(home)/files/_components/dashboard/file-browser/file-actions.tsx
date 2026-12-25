"use client";

import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { MoreVertical } from "lucide-react";
import { cn } from "@/lib/utils";
import { FILE_MENU, type FileMenuEntry } from "./file-menu-items";
import type { FileItemActions } from "./use-file-item-actions";
import { MENU_CONTENT, MENU_ITEM, MENU_ITEM_DANGER, MENU_SEPARATOR } from "./menu-styles";

/** The "⋮" button of a file: the same items as its right-click menu. The item renders `actions.dialogs`. */
export function FileActions({
	actions,
	entries,
	className,
}: {
	actions: FileItemActions;
	/** Instead of the item's own menu (the selection's menu while several are selected). */
	entries?: FileMenuEntry[];
	className?: string;
}) {
	return (
		<div className={cn("flex w-fit items-center justify-start", className)} onClick={e => e.stopPropagation()}>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button
						variant="ghost"
						size="icon"
						className="relative size-7 rounded-lg text-muted-foreground hover:text-foreground data-[state=open]:bg-accent"
					>
						<MoreVertical className="h-4 w-4" />
						<span className="sr-only">Open menu</span>
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end" className={MENU_CONTENT}>
					{(entries ?? FILE_MENU(actions)).map((entry, i) =>
						entry === "separator" ? (
							<DropdownMenuSeparator key={i} className={MENU_SEPARATOR} />
						) : (
							<DropdownMenuItem
								key={entry.label}
								onClick={entry.run}
								className={cn(MENU_ITEM, "cursor-pointer", entry.destructive && MENU_ITEM_DANGER)}
							>
								<entry.icon /> {entry.label}
							</DropdownMenuItem>
						)
					)}
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	);
}
