import {
	FilesDialog,
	FilesDialogBody,
	FilesDialogContent,
	FilesDialogFooter,
	FilesDialogHeader,
} from "./files-dialog";
import { useCreateFolder } from "@/app/v2/(version-2)/(home)/files/_hooks/useFileOperations";
import type { CreateFolderDialogProps } from "@/app/v2/(version-2)/(home)/files/_lib/types";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { FolderPlus } from "lucide-react";
import { toast } from "sonner";

export function CreateFolderDialog({ open, onOpenChange, parentId }: CreateFolderDialogProps) {
	const [folderName, setFolderName] = useState("");
	const { mutate: createFolder, isPending } = useCreateFolder();

	const handleCreateFolder = async (event: FormEvent) => {
		event.preventDefault();
		if (!folderName.trim()) return;

		try {
			createFolder(
				{ name: folderName, mimeType: "folder", parent: parentId },
				{
					onSuccess: async () => {
						onOpenChange(false);
						setFolderName("");
					},
				}
			);
		} catch {
			toast.error("Failed to create folder");
		}
	};

	const handleKeyDown = async (e: React.KeyboardEvent) => {
		if (e.key === "Enter") {
			e.preventDefault();
			await handleCreateFolder(e);
		}
	};

	const handleClose = () => {
		if (!isPending) {
			setFolderName("");
			onOpenChange(false);
		}
	};

	return (
		<FilesDialog open={open} onOpenChange={onOpenChange}>
			<FilesDialogContent size="md">
				<FilesDialogHeader
					icon={<FolderPlus />}
					title="Create New Folder"
					description={
						<>
							Enter a name for the new folder.
							{parentId && " It will be created in the current folder."}
						</>
					}
				/>
				<FilesDialogBody className="space-y-2">
					<Label htmlFor="folderName">Folder Name</Label>
					<Input
						id="folderName"
						value={folderName}
						onChange={e => setFolderName(e.target.value)}
						onKeyDown={handleKeyDown}
						placeholder="Enter folder name"
						disabled={isPending}
						autoFocus
						className="w-full"
					/>
				</FilesDialogBody>
				<FilesDialogFooter>
					<Button variant="outline" onClick={handleClose} disabled={isPending} className="cursor-pointer">
						Cancel
					</Button>
					<Button onClick={handleCreateFolder} disabled={isPending || !folderName.trim()} className="cursor-pointer">
						{isPending ? "Creating..." : "Create Folder"}
					</Button>
				</FilesDialogFooter>
			</FilesDialogContent>
		</FilesDialog>
	);
}
