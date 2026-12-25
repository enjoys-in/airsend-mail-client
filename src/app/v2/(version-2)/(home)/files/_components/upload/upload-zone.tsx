import { useCallback, useRef, useState, type ChangeEvent } from "react";
import { Progress } from "@/components/ui/progress";
import { formatFileSize } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { Label } from "@/components/ui/label";
import { Folder, Upload } from "lucide-react";
import { useDropzone } from "react-dropzone";

interface UploadZoneProps {
	onFilesSelected: (files: FileList | File[]) => void;
	isFolder?: boolean;
	isUploading?: boolean;
	uploadProgress?: number;
}

interface FileWithPath {
	webkitRelativePath?: string;
	name: string;
	size: number;
}

export function UploadZone({
	onFilesSelected,
	isFolder = false,
	isUploading = false,
	uploadProgress = 0,
}: UploadZoneProps) {
	const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
	const fileInputRef = useRef<HTMLInputElement>(null);

	const onDrop = useCallback(
		(acceptedFiles: File[]) => {
			setSelectedFiles(acceptedFiles);
			onFilesSelected(acceptedFiles);
		},
		[onFilesSelected]
	);

	const { getRootProps, getInputProps, isDragActive } = useDropzone({
		onDrop,
		noClick: true,
		noKeyboard: true,
		// A dropped folder is many files.
		multiple: true,
	});

	const truncateFilename = (filename: string, maxLength = 40) => {
		if (filename.length <= maxLength) return filename;

		const extension = filename.split(".").pop();
		const nameWithoutExt = filename.slice(0, filename.lastIndexOf("."));

		const start = nameWithoutExt.slice(0, Math.floor(maxLength / 2));
		const end = nameWithoutExt.slice(-Math.floor(maxLength / 4));

		return `${start}...${end}.${extension}`;
	};

	const handleManualSelect = (e: ChangeEvent<HTMLInputElement>) => {
		if (e.target.files) {
			const files = Array.from(e.target.files);
			setSelectedFiles(files);
			onFilesSelected(files);
		}
	};

	return (
		<div className="grid gap-4 py-4">
			{/* Hidden input for manual selection */}
			<input
				ref={fileInputRef}
				type="file"
				className="hidden"
				multiple={!isFolder}
				{...(isFolder ? { webkitdirectory: "true" } : {})}
				onChange={handleManualSelect}
			/>

			{/* Upload zone */}
			{!isUploading && (
				<div
					{...getRootProps()}
					className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
						isDragActive
							? "border-primary bg-primary/5"
							: "border-border hover:border-muted-foreground/40 hover:bg-muted/50"
					}`}
					onClick={() => fileInputRef.current?.click()}
				>
					<input {...getInputProps()} />

					{isFolder ? (
						<Folder className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
					) : (
						<Upload className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
					)}

					<p className="mb-1 text-sm font-medium text-foreground">
						{isDragActive
							? `Drop ${isFolder ? "folder" : "files"} here`
							: `Click here or drag and drop ${isFolder ? "a folder" : "files"}`}
					</p>
					<p className="text-xs text-muted-foreground">
						{isFolder ? "Upload an entire folder at once" : "Supports multiple files"}
					</p>
				</div>
			)}

			{/* Uploading state */}
			{isUploading && (
				<div className="space-y-4">
					<Label>Uploading...</Label>
					<Progress value={uploadProgress} className="h-2 w-full" />
					<p className="text-center text-sm text-muted-foreground">{uploadProgress}% complete</p>
				</div>
			)}

			{/* File preview */}
			{selectedFiles.length > 0 && !isUploading && (
				<div className="space-y-2">
					<Label>Selected {isFolder ? "folder contents" : "files"}:</Label>
					<div className="max-h-32 space-y-1 overflow-y-auto">
						{selectedFiles.slice(0, 10).map((file, index) => {
							const fileWithPath = file as FileWithPath;
							return (
								<div
									key={index}
									className="flex items-center gap-2 rounded-lg bg-muted/50 px-2.5 py-2 text-sm"
								>
									<Upload className="h-4 w-4 shrink-0 text-muted-foreground" />
									<span
										className="min-w-0 flex-1 truncate text-foreground"
										title={fileWithPath.webkitRelativePath || file.name}
									>
										{truncateFilename(fileWithPath.webkitRelativePath || file.name)}
									</span>
									<span className="ml-2 shrink-0 text-xs text-muted-foreground">
										{formatFileSize(file.size)}
									</span>
								</div>
							);
						})}
						{selectedFiles.length > 10 && (
							<p className="text-center text-xs text-muted-foreground">
								... and {selectedFiles.length - 10} more files
							</p>
						)}
					</div>
				</div>
			)}
		</div>
	);
}
