import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

// The Files dialogs, on AirSend's own dialog (the one mail and calendar use), laid out like the calendar's event dialog: an
// icon tile, title and description over a border, the body, then the actions on the right over a border. They portal to
// <body> and are styled by the app's stylesheet, not the files app's scoped one: no `.nimbus-root` utilities reach them,
// so they centre in the viewport like every other AirSend dialog.

export { Dialog as FilesDialog };

const SIZES = {
	sm: "sm:max-w-sm",
	md: "sm:max-w-md",
	lg: "sm:max-w-lg",
	xl: "sm:max-w-xl",
	"4xl": "sm:max-w-4xl",
} as const;

type ContentProps = ComponentPropsWithoutRef<typeof DialogContent> & { size?: keyof typeof SIZES };

export function FilesDialogContent({ size = "md", className, ...props }: ContentProps) {
	return (
		<DialogContent
			className={cn(
				"flex max-h-[90svh] w-[calc(100vw-1.5rem)] max-w-none flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:rounded-2xl",
				SIZES[size],
				className
			)}
			{...props}
		/>
	);
}

interface HeaderProps {
	icon?: ReactNode;
	title: ReactNode;
	description?: ReactNode;
	/** Extra controls on the right of the title (e.g. Refresh), left of the close button. */
	actions?: ReactNode;
	className?: string;
}

export function FilesDialogHeader({ icon, title, description, actions, className }: HeaderProps) {
	return (
		<DialogHeader
			className={cn("flex-row items-center gap-3 space-y-0 border-b border-border/60 py-4 pl-5 pr-12 text-left", className)}
		>
			{icon && (
				<span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border/60 bg-muted/50 text-foreground [&_svg]:size-[18px]">
					{icon}
				</span>
			)}
			<div className="min-w-0 flex-1">
				<DialogTitle className="truncate text-base font-semibold">{title}</DialogTitle>
				{description && <DialogDescription className="mt-0.5 text-xs">{description}</DialogDescription>}
			</div>
			{actions}
		</DialogHeader>
	);
}

export function FilesDialogBody({ className, ...props }: ComponentPropsWithoutRef<"div">) {
	return <div className={cn("min-h-0 flex-1 overflow-y-auto px-5 py-4", className)} {...props} />;
}

export function FilesDialogFooter({ className, ...props }: ComponentPropsWithoutRef<typeof DialogFooter>) {
	return (
		<DialogFooter
			className={cn(
				"flex-row items-center justify-end gap-2 border-t border-border/60 px-5 py-3 sm:space-x-0 [&_button]:rounded-lg",
				className
			)}
			{...props}
		/>
	);
}
