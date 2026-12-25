import {
	FilesDialog,
	FilesDialogBody,
	FilesDialogContent,
	FilesDialogFooter,
	FilesDialogHeader,
} from "./files-dialog";
import { DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
import type { Tag } from "@/app/v2/(version-2)/(home)/files/_packages/shared";

interface DeleteTagDialogProps {
	isOpen: boolean;
	onClose: () => void;
	onDelete: (id: string) => void;
	tag: Tag | null;
}

export function DeleteTagDialog({ isOpen, onClose, onDelete, tag }: DeleteTagDialogProps) {
	if (!tag) {
		return null;
	}

	const handleSubmit = () => {
		onDelete(tag.id);
		onClose();
	};

	return (
		<FilesDialog open={isOpen} onOpenChange={onClose}>
			<FilesDialogContent size="md">
				<FilesDialogHeader icon={<Trash2 className="text-destructive" />} title="Delete Tag" />
				<FilesDialogBody>
					<DialogDescription className="text-sm">
						Are you sure you want to delete the tag {tag.name} ? Be aware that this will delete all of its children as
						well. This action cannot be undone.
					</DialogDescription>
				</FilesDialogBody>
				<FilesDialogFooter>
					<Button variant="outline" onClick={onClose}>
						Cancel
					</Button>
					<Button variant="destructive" onClick={handleSubmit}>
						Delete
					</Button>
				</FilesDialogFooter>
			</FilesDialogContent>
		</FilesDialog>
	);
}
