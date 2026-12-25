// Menu look shared with the mail list's right-click menu (EmailContextMenu): rounded, blurred popover, 13px items with
// muted icons. Used by the Files context menus and "⋮" / "New" / tag dropdowns.

export const MENU_CONTENT =
	"w-56 rounded-xl border border-border/50 bg-popover/95 p-1.5 shadow-xl shadow-black/10 backdrop-blur-xl supports-[backdrop-filter]:bg-popover/80 dark:shadow-black/30";

export const MENU_ITEM =
	"flex cursor-default items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground";

export const MENU_ITEM_DANGER =
	"text-destructive focus:bg-destructive/10 focus:text-destructive [&_svg]:!text-destructive";

export const MENU_SEPARATOR = "my-1 bg-border/40";
