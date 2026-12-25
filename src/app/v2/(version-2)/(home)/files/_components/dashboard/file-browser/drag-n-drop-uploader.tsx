import { useUploadFile } from "@/app/v2/(version-2)/(home)/files/_hooks/useFileOperations";
import { AnimatePresence, motion } from "motion/react";
import { useSearch } from "@tanstack/react-router";
import { useDropzone } from "react-dropzone";
import { CloudUpload } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useTreeUpload } from "@/app/v2/(version-2)/(home)/files/_hooks/useTreeUpload";
import { planBrowserFiles } from "@/app/v2/(version-2)/(home)/files/_components/dialogs/upload-folder-dialog";

/**
 * Drop files on the list to upload them into the open folder. Progress, pause / cancel and retries are in the app's
 * upload panel (components/uploads), which stays on screen when the user leaves Files. Big files go up in resumable
 * chunks; the storage's own limit is checked by the service. A dropped folder keeps its folders (created here first).
 */
export default function DragNDropUploader({ children }: { children: React.ReactNode }) {
	const { mutate: uploadFile } = useUploadFile();
	const uploadTree = useTreeUpload();

	const searchParams = useSearch({ from: "/_protected/dashboard/$providerSlug/$accountId" });
	const parentId = searchParams.folderId ?? "root";

	const { getRootProps, isDragActive } = useDropzone({
		multiple: true,
		noClick: true,
		noKeyboard: true,
		noDragEventsBubbling: true,
		onDropAccepted: files => {
			const plan = planBrowserFiles(files);
			if (plan.folders.length === 0) return files.forEach(file => uploadFile({ file, parentId }));
			const label = new Set(plan.folders.map(f => f[0])).size === 1 ? plan.folders[0][0] : "Dropped folders";
			void uploadTree({ plan, parentId, label, fileOf: file => file }).catch(() => {
				// toasted by useTreeUpload
			});
		},
		onDropRejected: fileRejections => {
			const first = fileRejections[0];
			if (first) toast.error(`"${first.file.name}" could not be uploaded.`);
		},
		onError: error => {
			toast.error(error.message ?? "One or more files could not be uploaded.");
		},
	});

	return (
		<div
			{...getRootProps({
				className: cn(
					"relative flex min-h-0 flex-1 items-start justify-center rounded-2xl transition-all",
					isDragActive && "border-2 border-dashed border-primary/60 bg-primary/5"
				),
			})}
		>
			<AnimatePresence>
				{isDragActive && (
					<motion.div
						initial={{ opacity: 0, scale: 0.8, y: 20, filter: "blur(10px)" }}
						animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
						exit={{ opacity: 0, scale: 0.8, y: 20, filter: "blur(10px)" }}
						className="absolute inset-2 flex flex-col items-center justify-center gap-2"
					>
						<CloudUpload className="size-24" />
						<p className="text-sm font-semibold select-none">Drop files here to upload</p>
					</motion.div>
				)}
			</AnimatePresence>
			{children}
		</div>
	);
}
