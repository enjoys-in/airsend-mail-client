import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import type { DriveProvider, DriveProviderSlug, LimitedAccessAccount } from "../../_packages/shared";
import { filesPathOf, useFilesNavigate, useFilesPathname } from "../../_lib/files-nav";
import { providerToSlug } from "../../_packages/shared";
import { lastStorage, type StorageRef } from "../../_lib/last-storage";
import { storedStorage } from "../../_lib/session";
import { useUserInfoProvider } from "./user-info-provider";

interface AccountProvider {
	defaultProviderSlug: DriveProviderSlug | null;
	defaultProviderId: DriveProvider | null;
	defaultAccountId: string | null;
	error: Error | null;
	isLoading: boolean;
}

const DefaultAccountProviderContext = createContext<AccountProvider | undefined>(undefined);

const hasStorage = (accounts: readonly LimitedAccessAccount[], ref: StorageRef) =>
	accounts.some(a => a.providerId === ref.providerId && a.accountId === ref.accountId);

const pathOfStorage = (ref: StorageRef) => {
	const slug = providerToSlug(ref.providerId as DriveProvider);
	return slug ? filesPathOf("/dashboard/$providerSlug/$accountId", { providerSlug: slug, accountId: ref.accountId }) : null;
};

/** The drive page opened from the remembered storage before the storage list was known: checked once it is. */
let openedFromMemory: string | null = null;

// The default account is the ORGANIZATION's default storage (`isDefault`, set by an owner or admin). Until one is marked the
// first account is used. /dashboard opens the storage last opened (this tab, else this device) when it is still listed, or
// at once while the list is not known yet, so Files opens without waiting for it; else the default.
export function DefaultAccountProvider({ children }: { children: ReactNode }) {
	const { accounts, error, isLoading, isFetchingAccounts } = useUserInfoProvider();
	const navigate = useFilesNavigate();
	const pathname = useFilesPathname();

	const state = useMemo<AccountProvider>(() => {
		const account = accounts?.find(a => a.isDefault) ?? accounts?.[0] ?? null;
		const providerId = (account?.providerId as DriveProvider | undefined) ?? null;
		return {
			defaultProviderSlug: providerId ? (providerToSlug(providerId) ?? null) : null,
			defaultProviderId: providerId,
			defaultAccountId: account?.accountId ?? null,
			error,
			isLoading,
		};
	}, [accounts, error, isLoading]);

	useEffect(() => {
		if (pathname !== "/dashboard") return;
		const remembered = lastStorage() ?? storedStorage();
		const rememberedSlug = remembered ? providerToSlug(remembered.providerId as DriveProvider) : undefined;
		if (remembered && rememberedSlug && (!accounts || hasStorage(accounts, remembered))) {
			if (!accounts) openedFromMemory = pathOfStorage(remembered);
			navigate({
				to: "/dashboard/$providerSlug/$accountId",
				params: { providerSlug: rememberedSlug, accountId: remembered.accountId },
				replace: true,
			});
			return;
		}
		if (!state.defaultProviderSlug || !state.defaultAccountId) return;
		navigate({
			to: "/dashboard/$providerSlug/$accountId",
			params: { providerSlug: state.defaultProviderSlug, accountId: state.defaultAccountId },
			replace: true,
		});
	}, [pathname, accounts, state.defaultProviderSlug, state.defaultAccountId, navigate]);

	// Opened from memory before the storage list came: once the fetched list is in, a storage no longer listed (removed,
	// or the organization changed) gives way to the default.
	useEffect(() => {
		if (!openedFromMemory || !accounts || isFetchingAccounts) return;
		if (pathname !== openedFromMemory) {
			openedFromMemory = null;
			return;
		}
		openedFromMemory = null;
		const listed = accounts.some(a => pathOfStorage({ providerId: a.providerId, accountId: a.accountId }) === pathname);
		if (listed) return;
		if (state.defaultProviderSlug && state.defaultAccountId) {
			navigate({
				to: "/dashboard/$providerSlug/$accountId",
				params: { providerSlug: state.defaultProviderSlug, accountId: state.defaultAccountId },
				replace: true,
			});
		} else {
			navigate({ to: "/dashboard", replace: true });
		}
	}, [pathname, accounts, isFetchingAccounts, state.defaultProviderSlug, state.defaultAccountId, navigate]);

	return <DefaultAccountProviderContext.Provider value={state}>{children}</DefaultAccountProviderContext.Provider>;
}

export function useDefaultAccountProvider() {
	const context = useContext(DefaultAccountProviderContext);
	if (context === undefined) {
		throw new Error("usage of useDefaultAccountProvider must be used within a DefaultAccountProvider");
	}
	return context;
}
