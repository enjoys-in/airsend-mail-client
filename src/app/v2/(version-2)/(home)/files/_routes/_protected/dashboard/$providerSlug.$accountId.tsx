import { AccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import { SidebarInset, SidebarProvider } from "@/app/v2/(version-2)/(home)/files/_components/ui/sidebar";
import { createFileRoute } from "@tanstack/react-router";
import DndKitProvider from "@/app/v2/(version-2)/(home)/files/_components/providers/dnd-kit-provider";
import { FileTable } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/file-browser";
import { AppSidebar } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/sidebar";
import { useGetFiles } from "@/app/v2/(version-2)/(home)/files/_hooks/useFileOperations";
import { Header } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/header";
import { Suspense } from "react";
import { isServiceUnavailable } from "@/app/v2/(version-2)/(home)/files/_lib/service-unavailable";

type DashboardSearch = {
	folderId?: string;
	type?: string;
	id?: string;
};

export const Route = createFileRoute("/_protected/dashboard/$providerSlug/$accountId")({
	component: DrivePage,
	validateSearch: (search: Record<string, unknown>): DashboardSearch => {
		return {
			folderId: (search.folderId as string) || undefined,
			type: (search.type as string) || undefined,
			id: (search.id as string) || undefined,
		};
	},
});

function DrivePage() {
	const { folderId } = Route.useSearch();
	const currentFolderId = folderId ?? "root";

	const { data, isLoading, refetch, error, failureReason } = useGetFiles({
		parentId: currentFolderId,
		pageSize: 30,
		pageToken: undefined,
		// TODO: implement sorting, filtering, pagination, and a generalized web content/view interfaces
		returnedValues: ["id", "name", "mimeType", "size", "modifiedTime", "webContentLink", "webViewLink"],
	});
	// The files service went away but this folder's saved list is here: keep showing it, with a hint, instead of the error.
	const offline = data !== undefined && isServiceUnavailable(error ?? failureReason);

	return (
		<AccountProvider>
			<Suspense fallback={null}>
				<SidebarProvider>
					<AppSidebar />
					<SidebarInset className="p-1 md:peer-data-[variant=inset]:peer-data-[state=collapsed]:ml-0">
						<DndKitProvider parentId={currentFolderId}>
							<Header />
							<FileTable
								files={data || []}
								isLoading={isLoading}
								refetch={refetch}
								error={offline ? null : error}
								offline={offline}
							/>
						</DndKitProvider>
					</SidebarInset>
				</SidebarProvider>
			</Suspense>
		</AccountProvider>
	);
}
