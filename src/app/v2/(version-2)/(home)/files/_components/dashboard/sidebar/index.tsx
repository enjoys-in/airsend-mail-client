import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useMatchRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { Clock, HardDrive, ImageIcon, Menu, Share2, Star, Trash2, Users } from "lucide-react";
import { useTrash } from "@/app/v2/(version-2)/(home)/files/_hooks/useDriveViews";
import type { DriveView } from "@/app/v2/(version-2)/(home)/files/_lib/views";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import SidebarPinnedFiles from "@/app/v2/(version-2)/(home)/files/_components/dashboard/sidebar/sidebar-folders";
import StorageFooter from "@/app/v2/(version-2)/(home)/files/_components/dashboard/sidebar/sidebar-footer";
import UserAccount from "@/app/v2/(version-2)/(home)/files/_components/dashboard/sidebar/user-account";
import TagMenu from "@/app/v2/(version-2)/(home)/files/_components/dashboard/sidebar/tag-menu";
import { SourceSelector } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/header/source-selector";
import {
	FixedAccountProvider,
	useAccountProvider,
} from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import { useDefaultAccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/default-account-provider";
import { useUserInfoProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/user-info-provider";
import { useIsMobile } from "@/app/v2/(version-2)/(home)/files/_hooks/use-mobile";
import { lastStorage } from "@/app/v2/(version-2)/(home)/files/_lib/last-storage";
import { providerToSlug, type DriveProvider } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { useFilesSidebarSlot } from "../../../_lib/sidebar-slot";
import { SidebarRow } from "./sidebar-ui";
import { NewSidebarButton } from "@/app/v2/(version-2)/(home)/files/_components/new-actions";

/**
 * The Files sidebar, laid out like the mail sidebar and flat like it (labels and rows, no nested menus): the storage
 * switcher on top (where mail has the account switcher), New (like mail's Compose), "My files" and "Shared with me", Favorites and Tags, then the
 * storage used, Storage, Add storage, Settings, the theme switch and the signed-in user. The same sidebar is on every
 * Files page. `onNavigate` closes the mobile sheet after a choice.
 */
export function FilesSidebarContent({ onNavigate }: { onNavigate?: () => void }) {
	const search = useSearch({ strict: false }) as { folderId?: string; view?: string };
	const navigate = useNavigate();
	const matchRoute = useMatchRoute();
	const { providerId, accountId } = useAccountProvider();

	const providerSlug = providerId ? providerToSlug(providerId as DriveProvider) : undefined;
	const onDrive = !!matchRoute({ to: "/dashboard/$providerSlug/$accountId" });
	// Trash only where the files service keeps one (an older one deletes at once).
	const trash = useTrash(!!providerId && !!accountId);

	const openView = (view: DriveView) => {
		if (providerSlug && accountId) {
			navigate({ to: "/dashboard/$providerSlug/$accountId", params: { providerSlug, accountId }, search: { view } });
		} else {
			navigate({ to: "/dashboard" });
		}
		onNavigate?.();
	};
	const viewRow = (view: DriveView, label: string, icon: ReactNode) => (
		<SidebarRow key={view} active={onDrive && search.view === view} onClick={() => openView(view)}>
			{icon}
			<span className="truncate">{label}</span>
		</SidebarRow>
	);

	const openRoot = () => {
		if (providerSlug && accountId) {
			navigate({ to: "/dashboard/$providerSlug/$accountId", params: { providerSlug, accountId }, search: {} });
		} else {
			navigate({ to: "/dashboard" });
		}
		onNavigate?.();
	};

	return (
		<div className="flex h-full min-h-0 w-full flex-col bg-background text-foreground">
			<div className="shrink-0 border-b border-border/40">
				<SourceSelector onNavigate={onNavigate} />
			</div>

			<div className="min-h-0 flex-1 space-y-1 overflow-y-auto py-2">
				{providerId && accountId && (
					<div className="px-2 pb-1">
						<NewSidebarButton />
					</div>
				)}
				<nav className="flex flex-col gap-0.5 px-2" aria-label="Files">
					<SidebarRow active={onDrive && !search.folderId && !search.view} onClick={openRoot}>
						<HardDrive className="size-4 shrink-0" />
						<span className="truncate">My files</span>
					</SidebarRow>
					{viewRow("recent", "Recent", <Clock className="size-4 shrink-0" />)}
					{viewRow("starred", "Starred", <Star className="size-4 shrink-0" />)}
					{viewRow("photos", "Photos & videos", <ImageIcon className="size-4 shrink-0" />)}
					<SidebarRow
						active={!!matchRoute({ to: "/shared" })}
						onClick={() => {
							navigate({ to: "/shared" });
							onNavigate?.();
						}}
					>
						<Users className="size-4 shrink-0" />
						<span className="truncate">Shared with me</span>
					</SidebarRow>
					{viewRow("shared-by-me", "Shared by me", <Share2 className="size-4 shrink-0" />)}
					{trash.supported && trash.data !== undefined && viewRow("trash", "Trash", <Trash2 className="size-4 shrink-0" />)}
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
		</div>
	);
}

/**
 * Desktop: the sidebar lives in the AirSend sidebar panel (a portal keeps the app's router and query context); without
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

/**
 * For pages with no storage in their URL (Settings, Configure): the storage last opened in this tab, or the
 * organization's default, so the sidebar shows its pins, tags and quota.
 */
export function PageStorageProvider({ children }: { children: ReactNode }) {
	const { accounts } = useUserInfoProvider();
	const { defaultProviderId, defaultAccountId } = useDefaultAccountProvider();
	const last = lastStorage();
	const lastKnown = last && accounts?.some(a => a.providerId === last.providerId && a.accountId === last.accountId);
	return (
		<FixedAccountProvider
			providerId={lastKnown ? last.providerId : defaultProviderId}
			accountId={lastKnown ? last.accountId : defaultAccountId}
		>
			{children}
		</FixedAccountProvider>
	);
}
