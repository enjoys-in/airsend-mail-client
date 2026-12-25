import {
	FilesDialog,
	FilesDialogBody,
	FilesDialogContent,
	FilesDialogFooter,
	FilesDialogHeader,
} from "./files-dialog";
import { DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

interface DeleteFileDialogProps {
	isOpen: boolean;
	onClose: () => void;
	/** Resolves with a warning when the delete went through only partly (shown instead of "deleted"). */
	onDelete: () => Promise<{ warning?: string; trashedId?: string } | void>;
	fileName: string;
	fileType: "file" | "folder";
	/** The service keeps a trash: the item goes there (30 days) and can be put back. */
	trash?: boolean;
	/** Undo for the "Moved to trash" toast. */
	onUndo?: (trashedId: string) => void;
}

export function DeleteFileDialog({ isOpen, onClose, onDelete, fileName, fileType, trash = false, onUndo }: DeleteFileDialogProps) {
	const [isDeleting, setIsDeleting] = useState(false);

	const handleDelete = async () => {
		setIsDeleting(true);
		try {
			const result = await onDelete();
			const trashedId = result?.trashedId;
			if (result?.warning) toast.warning(result.warning);
			else if (trashedId)
				toast.success(`"${fileName}" moved to the trash`, {
					...(onUndo ? { action: { label: "Undo", onClick: () => onUndo(trashedId) } } : {}),
				});
			else toast.success(`${fileType === "folder" ? "Folder" : "File"} deleted successfully`);
			onClose();
		} catch (error) {
			// The delete itself already said why (and kept the item).
			console.error("Error deleting file:", error);
		} finally {
			setIsDeleting(false);
		}
	};

	const handleKeyDown = async (e: React.KeyboardEvent) => {
		if (e.key === "Enter") {
			e.preventDefault();
			await handleDelete();
		}
	};

	return (
		<FilesDialog open={isOpen} onOpenChange={onClose}>
			<FilesDialogContent size="md" onKeyDown={handleKeyDown}>
				<FilesDialogHeader
					icon={<Trash2 className="text-destructive" />}
					title={trash ? "Move to trash" : `Delete ${fileType === "folder" ? "Folder" : "File"}`}
				/>
				<FilesDialogBody>
					<DialogDescription className="text-sm">
						{trash ? (
							<>
								&quot;{fileName}&quot; goes to the trash
								{fileType === "folder" && " with everything in it"}. It can be restored from there for 30 days.
							</>
						) : (
							<>
								Are you sure you want to delete &quot;{fileName}&quot;? This action cannot be undone.
								{fileType === "folder" && " All files and subfolders inside this folder will also be deleted."}
							</>
						)}
					</DialogDescription>
				</FilesDialogBody>
				<FilesDialogFooter>
					<Button variant="outline" onClick={onClose} disabled={isDeleting}>
						Cancel
					</Button>
					<Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
						{isDeleting ? (trash ? "Moving…" : "Deleting...") : trash ? "Move to trash" : "Delete"}
					</Button>
				</FilesDialogFooter>
			</FilesDialogContent>
		</FilesDialog>
	);
}
