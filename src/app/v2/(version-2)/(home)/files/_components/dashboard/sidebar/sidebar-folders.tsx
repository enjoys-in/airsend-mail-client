import { FileText, Folder, PinOff, Star } from "lucide-react";
import { providerToSlug, type DriveProvider } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { usePinnedFiles, useUnpinFile } from "@/app/v2/(version-2)/(home)/files/_hooks/useDriveOps";
import { useNavigate, useSearch } from "@tanstack/react-router";
import type { PinnedFile } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { useState } from "react";
import { SidebarEmpty, SidebarSection, SidebarSkeletonRows, sidebarRowClass } from "./sidebar-ui";

// Helper to get a custom icon based on file type
function getFileIcon(type: string) {
	switch (type) {
		case "folder":
			return <Folder className="size-4 shrink-0" />;
		default:
			return <FileText className="size-4 shrink-0" />;
	}
}

export default function SidebarPinnedFiles({ onNavigate }: { onNavigate?: () => void }) {
	const searchParams = useSearch({ from: "/_protected/dashboard/$providerSlug/$accountId" });
	const navigate = useNavigate({ from: "/dashboard/$providerSlug/$accountId" });
	const [isOpen, setIsOpen] = useState(true);
	const { data: pinnedFiles, isLoading, error } = usePinnedFiles();
	const unpinFile = useUnpinFile();

	const handleUnpin = (id: string) => {
		unpinFile.mutate(id);
	};

	const handleNavigate = (file: PinnedFile) => {
		if (file.type === "folder") {
			navigate({
				to: "/dashboard/$providerSlug/$accountId",
				params: {
					providerSlug: providerToSlug(file.provider as DriveProvider),
					accountId: file.accountId,
				},
				search: { ...searchParams, folderId: file.fileId },
			});
			onNavigate?.();
		}
		// If not a folder, we don't navigate
	};

	return (
		<SidebarSection icon={<Star />} title="Favorites" open={isOpen} onToggle={() => setIsOpen(!isOpen)}>
			{error ? (
				<SidebarEmpty>Your Favorites seem empty.</SidebarEmpty>
			) : isLoading ? (
				<SidebarSkeletonRows />
			) : pinnedFiles && pinnedFiles.length > 0 ? (
				pinnedFiles.map(file => {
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
								title="Unpin"
								className="rounded p-1 text-muted-foreground/50 opacity-0 transition-opacity duration-150 hover:bg-accent hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
								onClick={e => {
									e.preventDefault();
									e.stopPropagation();
									handleUnpin(file.id);
								}}
							>
								<PinOff className="size-3" />
								<span className="sr-only">Unpin {file.name}</span>
							</button>
						</div>
					);
				})
			) : (
				<SidebarEmpty>Pin a file or folder to keep it here.</SidebarEmpty>
			)}
		</SidebarSection>
	);
}
