import { FileText, Folder, Star, StarOff } from "lucide-react";
import { folderSearch } from "@/app/v2/(version-2)/(home)/files/_lib/views";
import { providerToSlug, type DriveProvider } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { usePinnedFiles, useUnpinFile } from "@/app/v2/(version-2)/(home)/files/_hooks/useDriveOps";
import { useDashboardSearch, useFilesNavigate } from "@/app/v2/(version-2)/(home)/files/_lib/files-nav";
import type { PinnedFile } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { ShowMoreList, SidebarEmpty, SidebarSection, SidebarSkeletonRows, sidebarRowClass } from "./sidebar-ui";

// Helper to get a custom icon based on file type
function getFileIcon(type: string) {
	switch (type) {
		case "folder":
			return <Folder className="size-4 shrink-0" />;
		default:
			return <FileText className="size-4 shrink-0" />;
	}
}

/** Starred files and folders (the pins API). Works on every Files page (the drive, Settings, Configure). */
export default function SidebarPinnedFiles({ onNavigate }: { onNavigate?: () => void }) {
	const searchParams = useDashboardSearch();
	const navigate = useFilesNavigate();
	const { data: pinnedFiles, isLoading, error } = usePinnedFiles();
	const unpinFile = useUnpinFile();

	const handleUnpin = (id: string) => {
		unpinFile.mutate(id);
	};

	// A folder opens; a file opens in the viewer, over the Starred list.
	const handleNavigate = (file: PinnedFile) => {
		navigate({
			to: "/dashboard/$providerSlug/$accountId",
			params: {
				providerSlug: providerToSlug(file.provider as DriveProvider) ?? "",
				accountId: file.accountId,
			},
			search: file.type === "folder" ? folderSearch(file.fileId) : { view: "starred", id: file.fileId },
		});
		onNavigate?.();
	};

	return (
		<SidebarSection icon={<Star />} title="Starred">
			{error ? (
				<SidebarEmpty>Nothing starred yet.</SidebarEmpty>
			) : isLoading ? (
				<SidebarSkeletonRows />
			) : pinnedFiles && pinnedFiles.length > 0 ? (
				<ShowMoreList
					items={pinnedFiles}
					render={file => {
						const active = file.type === "folder" && searchParams.folderId === file.fileId;
						return (
							<div key={file.id} className={sidebarRowClass(active, "pr-1")} title={file.name}>
								<button
									type="button"
									onClick={() => handleNavigate(file)}
									className="flex min-w-0 flex-1 items-center gap-2 text-left"
								>
									{getFileIcon(file.type)}
									<span className="truncate">{file.name}</span>
								</button>
								<button
									type="button"
									title="Remove from Starred"
									className="rounded p-1 text-muted-foreground/50 opacity-0 transition-opacity duration-150 hover:bg-accent hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
									onClick={e => {
										e.preventDefault();
										e.stopPropagation();
										handleUnpin(file.id);
									}}
								>
									<StarOff className="size-3" />
									<span className="sr-only">Remove {file.name} from Starred</span>
								</button>
							</div>
						);
					}}
				/>
			) : (
				<SidebarEmpty>Star a file or folder to keep it here.</SidebarEmpty>
			)}
		</SidebarSection>
	);
}
