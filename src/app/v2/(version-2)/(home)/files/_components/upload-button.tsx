import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { UploadFolderDialog } from "@/app/v2/(version-2)/(home)/files/_components/dialogs/upload-folder-dialog";
import { CreateFolderDialog } from "@/app/v2/(version-2)/(home)/files/_components/dialogs/create-folder-dialog";
import { UploadFileDialog } from "@/app/v2/(version-2)/(home)/files/_components/dialogs/upload-files-dialog";
import { FolderPlus, FolderUp, Plus, Upload } from "lucide-react";
import { useSearch } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { MENU_CONTENT, MENU_ITEM } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/file-browser/menu-styles";

export function UploadButton({ name }: { name: string }) {
	const [uploadFileOpen, setUploadFileOpen] = useState(false);
	const [uploadFolderOpen, setUploadFolderOpen] = useState(false);
	const [createFolderOpen, setCreateFolderOpen] = useState(false);
	const searchParams = useSearch({ from: "/_protected/dashboard/$providerSlug/$accountId" });
	const folderId = searchParams.folderId ?? "root";

	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button size="sm" className="h-8 shrink-0 gap-1.5 rounded-lg px-3 text-xs font-medium">
						<Plus className="h-4 w-4" />
						{name} <span className="sr-only">Open menu</span>
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end" className={cn(MENU_CONTENT, "w-48")}>
					<DropdownMenuItem onClick={() => setUploadFileOpen(true)} className={cn(MENU_ITEM, "cursor-pointer")}>
						<Upload />
						Upload files
					</DropdownMenuItem>
					<DropdownMenuItem onClick={() => setUploadFolderOpen(true)} className={cn(MENU_ITEM, "cursor-pointer")}>
						<FolderUp />
						Upload folder
					</DropdownMenuItem>
					<DropdownMenuItem onClick={() => setCreateFolderOpen(true)} className={cn(MENU_ITEM, "cursor-pointer")}>
						<FolderPlus />
						Create folder
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>

			<UploadFileDialog open={uploadFileOpen} onOpenChange={setUploadFileOpen} parentId={folderId} />

			<UploadFolderDialog open={uploadFolderOpen} onOpenChange={setUploadFolderOpen} parentId={folderId} />

			<CreateFolderDialog open={createFolderOpen} onOpenChange={setCreateFolderOpen} parentId={folderId} />
		</>
	);
}
