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
	onDelete: () => Promise<{ warning?: string } | void>;
	fileName: string;
	fileType: "file" | "folder";
}

export function DeleteFileDialog({ isOpen, onClose, onDelete, fileName, fileType }: DeleteFileDialogProps) {
	const [isDeleting, setIsDeleting] = useState(false);

	const handleDelete = async () => {
		setIsDeleting(true);
		try {
			const result = await onDelete();
			if (result?.warning) toast.warning(result.warning);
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
				<FilesDialogHeader icon={<Trash2 className="text-destructive" />} title={`Delete ${fileType === "folder" ? "Folder" : "File"}`} />
				<FilesDialogBody>
					<DialogDescription className="text-sm">
						Are you sure you want to delete &quot;{fileName}&quot;? This action cannot be undone.
						{fileType === "folder" && " All files and subfolders inside this folder will also be deleted."}
					</DialogDescription>
				</FilesDialogBody>
				<FilesDialogFooter>
					<Button variant="outline" onClick={onClose} disabled={isDeleting}>
						Cancel
					</Button>
					<Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
						{isDeleting ? "Deleting..." : "Delete"}
					</Button>
				</FilesDialogFooter>
			</FilesDialogContent>
		</FilesDialog>
	);
}
