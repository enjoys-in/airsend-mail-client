"use client";

import { AccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import DndKitProvider from "@/app/v2/(version-2)/(home)/files/_components/providers/dnd-kit-provider";
import { FileTable } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/file-browser";
import { AppSidebar } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/sidebar";
import { useGetFiles } from "@/app/v2/(version-2)/(home)/files/_hooks/useFileOperations";
import { Header } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/header";
import { Suspense, useEffect } from "react";
import { rememberStorage } from "@/app/v2/(version-2)/(home)/files/_lib/last-storage";
import { slugToProvider, type DriveProviderSlug } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { isServiceUnavailable } from "@/app/v2/(version-2)/(home)/files/_lib/service-unavailable";
import { NewActionsProvider } from "@/app/v2/(version-2)/(home)/files/_components/new-actions";
import { safeDecode, useDashboardSearch, useDriveParams } from "@/app/v2/(version-2)/(home)/files/_lib/files-nav";
import { DriveViewBody } from "@/app/v2/(version-2)/(home)/files/_components/views";

// /v2/files/dashboard/<providerSlug>/<accountId>: a storage's files. The folder, view (Recent, search...) and the file open
// in the viewer are in the query string, so moving between them stays on this page.
export default function DrivePage() {
	const { folderId, view } = useDashboardSearch();
	const { providerSlug, accountId } = useDriveParams();
	// Settings and Configure show this storage in their sidebar too.
	useEffect(() => {
		const providerId = slugToProvider(providerSlug as DriveProviderSlug);
		if (providerId && accountId) rememberStorage({ providerId, accountId: safeDecode(accountId) });
	}, [providerSlug, accountId]);
	const currentFolderId = folderId ?? "root";

	// A view (Recent, search…) shows its own list; the folder's list is not loaded meanwhile.
	const { data, isLoading, refetch, error, failureReason } = useGetFiles({
		enabled: !view,
		parentId: currentFolderId,
		pageSize: 100,
		pageToken: undefined,
		// TODO: implement sorting, filtering, pagination, and a generalized web content/view interfaces
		returnedValues: ["id", "name", "mimeType", "size", "modifiedTime", "webContentLink", "webViewLink"],
	});
	// The files service went away but this folder's saved list is here: keep showing it, with a hint, instead of the error.
	const offline = data !== undefined && isServiceUnavailable(error ?? failureReason);

	return (
		<AccountProvider>
			<Suspense fallback={null}>
				{/* New (upload files / folder, new folder) for the open folder: the header, sidebar and file list open it. */}
				<NewActionsProvider folderId={currentFolderId}>
					{/* Desktop: the sidebar renders into the AirSend sidebar panel; phones open it from the header. */}
					<div className="flex h-full min-h-0 w-full">
						<AppSidebar />
						<main className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
							<DndKitProvider parentId={currentFolderId}>
								<Header />
								<div className="min-h-0 flex-1">
									{view ? (
										<DriveViewBody view={view} />
									) : (
										<FileTable
											files={data || []}
											isLoading={isLoading}
											refetch={refetch}
											error={offline ? null : error}
											offline={offline}
										/>
									)}
								</div>
							</DndKitProvider>
						</main>
					</div>
				</NewActionsProvider>
			</Suspense>
		</AccountProvider>
	);
}
