import { useState, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

// The Files sidebar's rows and section labels, drawn like the mail sidebar's folders and labels (ListFolders,
// SidebarCollections): 32px rounded rows, 13px text, accent for the open item, small uppercase section labels. Flat: no
// collapsible or nested menus; a long list shows its first items and "Show N more".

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

/** A labelled group of rows ("Favorites", "Tags"), with an optional action next to the label. */
export function SidebarSection({
	icon,
	title,
	action,
	children,
}: {
	icon?: ReactNode;
	title: string;
	action?: ReactNode;
	children: ReactNode;
}) {
	return (
		<div className="space-y-0.5 px-2">
			<div className="flex h-7 items-center gap-2 px-1 text-xs font-medium uppercase tracking-wider text-muted-foreground/60 [&_svg]:size-[13px]">
				{icon}
				<span className="min-w-0 flex-1 truncate">{title}</span>
				{action}
			</div>
			<div className="flex flex-col gap-0.5">{children}</div>
		</div>
	);
}

/** The first `limit` items, then "Show N more" / "Show less", like the mail sidebar's folder and label lists. */
export function ShowMoreList<T>({
	items,
	limit = 5,
	render,
}: {
	items: T[];
	limit?: number;
	render: (item: T) => ReactNode;
}) {
	const [all, setAll] = useState(false);
	const visible = all ? items : items.slice(0, limit);
	return (
		<>
			{visible.map(render)}
			{items.length > limit && (
				<button
					type="button"
					onClick={() => setAll(!all)}
					className="px-2 py-1 text-left text-[11px] text-muted-foreground/50 transition-colors duration-150 hover:text-muted-foreground"
				>
					{all ? "Show less" : `Show ${items.length - limit} more`}
				</button>
			)}
		</>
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
