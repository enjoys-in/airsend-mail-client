import { FilesDialog, FilesDialogBody, FilesDialogContent, FilesDialogFooter, FilesDialogHeader } from "./files-dialog";
import { UploadZone } from "@/app/v2/(version-2)/(home)/files/_components/upload/upload-zone";
import { useEffect, useState, type FormEvent } from "react";
import { useUploadFile } from "@/app/v2/(version-2)/(home)/files/_hooks/useFileOperations";
import type { UploadFileDialogProps } from "@/app/v2/(version-2)/(home)/files/_lib/types";
import { Button } from "@/components/ui/button";
import { Upload } from "lucide-react";
import { toast } from "sonner";

export function UploadFileDialog({ open, onOpenChange, parentId }: UploadFileDialogProps) {
	const [selectedFiles, setSelectedFiles] = useState<FileList | null>(null);

	const { mutate: uploadFile } = useUploadFile();

	// Reset states when dialog closes
	useEffect(() => {
		if (!open) setSelectedFiles(null);
	}, [open]);

	const handleKeyDown = async (e: React.KeyboardEvent) => {
		if (e.key === "Enter") {
			e.preventDefault();
			await handleUploadFile(e);
		}
	};

	// The files join the app's upload queue and the dialog closes: progress, pause / cancel and retries are in the upload
	// panel, which stays when the user moves on. Failures are toasted by useUploadFile.
	const handleUploadFile = async (event: FormEvent) => {
		event.preventDefault();
		if (!selectedFiles || selectedFiles.length === 0) return;
		const files = Array.from(selectedFiles);
		for (const file of files) uploadFile({ file, parentId });
		toast.success(files.length === 1 ? `Uploading ${files[0].name}` : `Uploading ${files.length} files`);
		onOpenChange(false);
	};

	return (
		<FilesDialog open={open} onOpenChange={onOpenChange}>
			<FilesDialogContent size="md" onKeyDown={handleKeyDown}>
				<FilesDialogHeader icon={<Upload />} title="Upload Files" description="Click or drag and drop files below to upload." />
				<form className="flex min-h-0 flex-1 flex-col" onSubmit={handleUploadFile}>
					<FilesDialogBody className="py-0">
						<UploadZone onFilesSelected={files => setSelectedFiles(files as FileList)} />
					</FilesDialogBody>
					<FilesDialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => {
								onOpenChange(false);
								setSelectedFiles(null);
							}}
							className="cursor-pointer"
						>
							Cancel
						</Button>
						<Button type="submit" disabled={!selectedFiles || selectedFiles.length === 0} className="cursor-pointer">
							{`Upload ${selectedFiles && selectedFiles.length > 0 ? `(${selectedFiles.length})` : ""}`}
						</Button>
					</FilesDialogFooter>
				</form>
			</FilesDialogContent>
		</FilesDialog>
	);
}
