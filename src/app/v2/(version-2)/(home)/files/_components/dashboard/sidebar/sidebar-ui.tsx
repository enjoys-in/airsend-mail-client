import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";

// The Files sidebar's rows and section headers, drawn like the mail sidebar's folders and labels (ListFolders,
// SidebarCollections): 32px rounded rows, 13px text, accent for the open item, and small uppercase section titles.

export function sidebarRowClass(active = false, className?: string) {
	return cn(
		"group flex h-8 w-full min-w-0 items-center gap-2 rounded-lg px-2 text-left text-[13px] transition-colors duration-150 ease-out",
		active ? "bg-accent font-medium text-accent-foreground" : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
		className
	);
}

export function SidebarRow({
	active,
	className,
	...props
}: ComponentPropsWithoutRef<"button"> & { active?: boolean }) {
	return <button type="button" className={sidebarRowClass(active, className)} {...props} />;
}

/** A collapsible section ("Favorites", "Tags") with the mail sidebar's header style and an optional action on the right. */
export function SidebarSection({
	icon,
	title,
	open,
	onToggle,
	action,
	children,
}: {
	icon: ReactNode;
	title: string;
	open: boolean;
	onToggle: () => void;
	action?: ReactNode;
	children: ReactNode;
}) {
	return (
		<div className="space-y-0.5 px-2">
			<div className="flex items-center gap-1">
				<button
					type="button"
					onClick={onToggle}
					aria-expanded={open}
					className="flex h-7 min-w-0 flex-1 items-center gap-2 px-1 text-xs font-medium uppercase tracking-wider text-muted-foreground/60 transition-colors duration-150 hover:text-muted-foreground [&_svg]:size-[13px]"
				>
					{icon}
					<span className="truncate">{title}</span>
					<ChevronUp className={cn("ml-auto transition-transform duration-200", open ? "rotate-0" : "rotate-180")} />
				</button>
				{action}
			</div>
			{open && <div className="flex flex-col gap-0.5">{children}</div>}
		</div>
	);
}

export function SidebarSkeletonRows({ count = 3 }: { count?: number }) {
	return (
		<>
			{Array.from({ length: count }, (_, i) => (
				<div key={i} className="flex h-8 items-center gap-2 rounded-lg px-2">
					<div className="h-4 w-4 animate-pulse rounded bg-muted" />
					<div className="h-3 w-24 animate-pulse rounded bg-muted" />
				</div>
			))}
		</>
	);
}

export function SidebarEmpty({ children }: { children: ReactNode }) {
	return <p className="px-2 py-1.5 text-xs text-muted-foreground/60">{children}</p>;
}
