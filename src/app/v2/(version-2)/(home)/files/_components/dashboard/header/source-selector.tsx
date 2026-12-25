import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { GoogleDriveIcon, LogoIcon, S3Icon, TelegramIcon } from "@/app/v2/(version-2)/(home)/files/_components/icons";
import { useUserInfoProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/user-info-provider";
import { useAccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import type { LimitedAccessAccount } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { useNavigate } from "@tanstack/react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { Check, ChevronsUpDown, Plus, Settings2 } from "lucide-react";
import { useEffect, useState } from "react";
import { providerLabel } from "@/app/v2/(version-2)/(home)/files/_lib/providers";
import { useOrganization } from "@/app/v2/(version-2)/(home)/files/_lib/session";
import { cn } from "@/lib/utils";
import { MENU_ITEM, MENU_SEPARATOR } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/file-browser/menu-styles";

export function providerToIcon(providerId: string) {
	switch (providerId) {
		case "s3":
			return <S3Icon className="h-5 w-5" />;
		case "telegram":
			return <TelegramIcon className="h-5 w-5" />;
		case "google":
			return <GoogleDriveIcon className="h-5 w-5" />;
		default:
			return <LogoIcon className="h-5 w-5" />;
	}
}

/**
 * The open storage account, at the top of the Files sidebar like the mail account switcher: switch to another of the
 * organization's storages, add one (owners and admins) or manage them.
 */
export function SourceSelector({ onNavigate }: { onNavigate?: () => void }) {
	const { accounts, isLoading } = useUserInfoProvider();
	const { canManageStorage } = useOrganization();
	const { providerId, accountId, setDriveProviderById } = useAccountProvider();
	const [selectedAccountNickname, setSelectedAccountNickname] = useState<string | null | undefined>(null);
	const [selectedIcon, setSelectedIcon] = useState(<LogoIcon className="h-5 w-5" />);
	const navigate = useNavigate({ from: "/dashboard/$providerSlug/$accountId" });

	useEffect(() => {
		if (providerId && accountId) {
			const account = accounts?.find(account => account.providerId === providerId && account.accountId === accountId);
			if (account) {
				// Batch state updates to avoid race conditions
				const newNickname = account.nickname;
				const newIcon = providerToIcon(account.providerId);

				setSelectedAccountNickname(newNickname);
				setSelectedIcon(newIcon);
			}
		}
	}, [providerId, accountId, accounts]);

	const handleSourceSelect = (account: LimitedAccessAccount) => {
		setDriveProviderById(account.providerId, account.accountId);
		onNavigate?.();
	};

	// Loading state
	if (isLoading || !accounts?.length) {
		return (
			<div className="flex items-center gap-2 p-2">
				<Skeleton className="size-8 rounded-lg" />
				<div className="flex flex-1 flex-col gap-1.5">
					<Skeleton className="h-3 w-24" />
					<Skeleton className="h-2.5 w-16" />
				</div>
			</div>
		);
	}

	return (
		<div className="w-full p-1">
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<button
						type="button"
						className="flex w-full items-center gap-2 rounded-lg p-2 text-left transition-colors hover:bg-accent/50 data-[state=open]:bg-accent data-[state=open]:text-accent-foreground"
					>
						<span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background">
							{selectedIcon}
						</span>
						<span className="flex min-w-0 flex-1 flex-col">
							<span className="truncate text-sm font-medium text-foreground">
								{selectedAccountNickname || (providerId ? providerLabel(providerId) : "Select a source")}
							</span>
							<span className="truncate text-xs text-muted-foreground">
								{providerId ? providerLabel(providerId) : "Storage"}
							</span>
						</span>
						<ChevronsUpDown className="ml-auto size-4 shrink-0 text-muted-foreground" />
					</button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="start" className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg">
					<DropdownMenuLabel className="text-xs text-muted-foreground">Storage</DropdownMenuLabel>
					<div className="max-h-60 overflow-y-auto">
						{accounts?.length ? (
							accounts?.map(account => {
								const active = account.providerId === providerId && account.accountId === accountId;
								return (
									<DropdownMenuItem
										key={account.accountId}
										onClick={() => handleSourceSelect(account)}
										className="cursor-pointer gap-2 p-2"
									>
										<span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-background">
											{providerToIcon(account.providerId)}
										</span>
										<span className="min-w-0 flex-1 truncate text-sm">
											{account.nickname || providerLabel(account.providerId)}
										</span>
										{active && <Check className="size-4 shrink-0 text-primary" />}
									</DropdownMenuItem>
								);
							})
						) : (
							<DropdownMenuItem disabled>
								<span className="text-muted-foreground">Sources</span>
							</DropdownMenuItem>
						)}
					</div>
					<DropdownMenuSeparator className={MENU_SEPARATOR} />
					{canManageStorage && (
						<DropdownMenuItem
							onClick={() => {
								navigate({ to: "/configure/storage/new" });
								onNavigate?.();
							}}
							className={cn(MENU_ITEM, "cursor-pointer")}
						>
							<Plus />
							<span>Add storage</span>
						</DropdownMenuItem>
					)}
					<DropdownMenuItem
						onClick={() => {
							navigate({ to: "/configure/storage" });
							onNavigate?.();
						}}
						className={cn(MENU_ITEM, "cursor-pointer")}
					>
						<Settings2 />
						<span>{canManageStorage ? "Manage storage" : "Storage details"}</span>
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	);
}
