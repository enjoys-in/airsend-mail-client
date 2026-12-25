import { useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { HardDrive, Menu, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import SidebarPinnedFiles from "@/app/v2/(version-2)/(home)/files/_components/dashboard/sidebar/sidebar-folders";
import StorageFooter from "@/app/v2/(version-2)/(home)/files/_components/dashboard/sidebar/sidebar-footer";
import UserAccount from "@/app/v2/(version-2)/(home)/files/_components/dashboard/sidebar/user-account";
import TagMenu from "@/app/v2/(version-2)/(home)/files/_components/dashboard/sidebar/tag-menu";
import { SourceSelector } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/header/source-selector";
import { SharedWithMeDialog } from "@/app/v2/(version-2)/(home)/files/_components/dialogs/shared-with-me-dialog";
import { useIsMobile } from "@/app/v2/(version-2)/(home)/files/_hooks/use-mobile";
import { useFilesSidebarSlot } from "../../../_lib/sidebar-slot";
import { SidebarRow } from "./sidebar-ui";

/**
 * The Files sidebar, laid out like the mail sidebar: the storage switcher on top (where mail has the account switcher),
 * "My files" and "Shared with me", then Favorites and Tags, and at the bottom the storage used, Settings, Storage, the
 * theme switch and the signed-in user. `onNavigate` closes the mobile sheet after a choice.
 */
export function FilesSidebarContent({ onNavigate }: { onNavigate?: () => void }) {
	const search = useSearch({ from: "/_protected/dashboard/$providerSlug/$accountId" });
	const navigate = useNavigate({ from: "/dashboard/$providerSlug/$accountId" });
	const [sharedOpen, setSharedOpen] = useState(false);

	const openRoot = () => {
		const { folderId: _folderId, ...rest } = search;
		navigate({ search: rest });
		onNavigate?.();
	};

	return (
		<div className="flex h-full min-h-0 w-full flex-col bg-background text-foreground">
			<div className="shrink-0 border-b border-border/40">
				<SourceSelector onNavigate={onNavigate} />
			</div>

			<div className="min-h-0 flex-1 space-y-1 overflow-y-auto py-2">
				<nav className="flex flex-col gap-0.5 px-2" aria-label="Files">
					<SidebarRow active={!search.folderId} onClick={openRoot}>
						<HardDrive className="size-4 shrink-0" />
						<span className="truncate">My files</span>
					</SidebarRow>
					<SidebarRow onClick={() => setSharedOpen(true)}>
						<Users className="size-4 shrink-0" />
						<span className="truncate">Shared with me</span>
					</SidebarRow>
				</nav>
				<div className="mx-4 my-1">
					<Separator className="bg-border/30" />
				</div>
				<SidebarPinnedFiles onNavigate={onNavigate} />
				<div className="mx-4 my-1">
					<Separator className="bg-border/30" />
				</div>
				<TagMenu />
			</div>

			<StorageFooter onNavigate={onNavigate} />
			<UserAccount />
			<SharedWithMeDialog isOpen={sharedOpen} onClose={() => setSharedOpen(false)} />
		</div>
	);
}

/**
 * Desktop: the sidebar lives in the AirSend sidebar's panel (a portal keeps the app's router and query context); without
 * that panel it sits on the left of the page. Phones get the sheet from the header instead (MobileFilesSidebar).
 */
export function AppSidebar() {
	const hostSlot = useFilesSidebarSlot();
	const isMobile = useIsMobile();

	if (isMobile) return null;
	if (hostSlot) return createPortal(<FilesSidebarContent />, hostSlot);
	return (
		<aside className="hidden w-64 shrink-0 border-r border-border/40 md:flex">
			<FilesSidebarContent />
		</aside>
	);
}

/** Phones: the hamburger in the Files header opens the sidebar from the left, like the mail sidebar sheet. */
export function MobileFilesSidebar() {
	const [open, setOpen] = useState(false);
	return (
		<Sheet open={open} onOpenChange={setOpen}>
			<SheetTrigger asChild>
				<Button variant="ghost" size="icon" className="size-8 shrink-0 md:hidden">
					<Menu className="size-4" />
					<span className="sr-only">Open the Files menu</span>
				</Button>
			</SheetTrigger>
			<SheetContent side="left" className="flex w-[300px] flex-col p-0">
				<SheetHeader className="sr-only">
					<SheetTitle>Files</SheetTitle>
				</SheetHeader>
				<FilesSidebarContent onNavigate={() => setOpen(false)} />
			</SheetContent>
		</Sheet>
	);
}
