import { useMemo, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import { AlertTriangle, FileArchive, FileIcon, Folder, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { formatFileSize } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { useTreeUpload } from "@/app/v2/(version-2)/(home)/files/_hooks/useTreeUpload";
import { planTree, SKIP_REASON_LABEL, type TreePlan } from "@/app/v2/(version-2)/(home)/files/_lib/zip/extract-plan";
import { fitName, typeFromName, cleanSegment } from "@/app/v2/(version-2)/(home)/files/_lib/zip/names";
import {
	canInflate,
	readZipEntries,
	unreadableReason,
	zipEntryFile,
	type ZipEntryInfo,
} from "@/app/v2/(version-2)/(home)/files/_lib/zip/zip-reader";
import { FilesDialog, FilesDialogBody, FilesDialogContent, FilesDialogFooter, FilesDialogHeader } from "./files-dialog";

interface ExtractZipDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	parentId: string;
}

interface Picked {
	zip: File;
	plan: TreePlan<ZipEntryInfo>;
	/** Entries this browser can't extract (password, unknown compression). */
	unreadable: { path: string; reason: string }[];
	needsInflate: boolean;
}

const PREVIEW_LINES = 200;

/** "archive.zip" → "archive", the folder it extracts into. */
const folderNameOf = (zip: File) => fitName(cleanSegment(zip.name.replace(/\.zip$/i, "")) || "Extracted");

/**
 * Upload ZIP and extract: the ZIP is read in this browser (its list of entries first, then one entry at a time), the
 * folders are created in the open folder and every file goes through the upload queue. What will be created is shown
 * first, to confirm. Skipped: __MACOSX, .DS_Store and paths that would leave the folder ("..", absolute paths).
 * Uploading a .zip with Upload files keeps it a .zip.
 */
export function ExtractZipDialog({ open, onOpenChange, parentId }: ExtractZipDialogProps) {
	const [picked, setPicked] = useState<Picked | null>(null);
	const [reading, setReading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [intoFolder, setIntoFolder] = useState(true);
	const inputRef = useRef<HTMLInputElement>(null);
	const uploadTree = useTreeUpload();

	const setOpen = (isOpen: boolean) => {
		if (!isOpen) {
			setPicked(null);
			setError(null);
			setReading(false);
			setIntoFolder(true);
		}
		onOpenChange(isOpen);
	};

	const pick = async (zip: File | undefined) => {
		if (!zip) return;
		setReading(true);
		setError(null);
		setPicked(null);
		try {
			const entries = await readZipEntries(zip);
			const unreadable: Picked["unreadable"] = [];
			const readable = entries.filter(e => {
				const reason = e.dir ? null : unreadableReason(e);
				if (reason) unreadable.push({ path: e.name, reason });
				return !reason;
			});
			const plan = planTree(readable.map(e => ({ path: e.name, dir: e.dir, size: e.size, ref: e })));
			setPicked({ zip, plan, unreadable, needsInflate: plan.files.some(f => f.ref.method === 8) });
			// A ZIP that already holds one folder ("photos.zip" → "photos/…") extracts as it is; loose files get a folder.
			const tops = new Set([...plan.folders.map(f => f[0]), ...plan.files.map(f => f.dirs[0] ?? "")]);
			setIntoFolder(!(tops.size === 1 && !tops.has("")));
		} catch (err) {
			setError(err instanceof Error ? err.message : "This ZIP can't be read");
		} finally {
			setReading(false);
		}
	};

	const { getRootProps, getInputProps, isDragActive } = useDropzone({
		onDrop: files => void pick(files[0]),
		noClick: true,
		noKeyboard: true,
		multiple: false,
		accept: { "application/zip": [".zip"], "application/x-zip-compressed": [".zip"] },
	});

	// With "into a new folder", everything goes one level down, into a folder named like the ZIP.
	const plan = useMemo(() => {
		if (!picked) return null;
		if (!intoFolder) return picked.plan;
		const top = folderNameOf(picked.zip);
		return {
			...picked.plan,
			folders: [[top], ...picked.plan.folders.map(f => [top, ...f])],
			files: picked.plan.files.map(f => ({ ...f, dirs: [top, ...f.dirs] })),
		};
	}, [picked, intoFolder]);

	const preview = useMemo(() => {
		if (!plan) return [];
		const lines: { path: string; folder: boolean; size?: number }[] = [
			...plan.folders.map(f => ({ path: `${f.join("/")}/`, folder: true })),
			...plan.files.map(f => ({ path: [...f.dirs, f.name].join("/"), folder: false, size: f.size })),
		];
		return lines.sort((a, b) => a.path.localeCompare(b.path));
	}, [plan]);

	const inflateMissing = !!picked?.needsInflate && !canInflate();
	const skipped = picked ? [...picked.plan.skipped.map(s => ({ path: s.path, reason: SKIP_REASON_LABEL[s.reason] })), ...picked.unreadable] : [];
	const nothing = !!plan && plan.files.length === 0 && plan.folders.length === 0;

	const extract = () => {
		if (!picked || !plan) return;
		const { zip } = picked;
		setOpen(false);
		void uploadTree({
			plan,
			parentId,
			label: zip.name,
			fileOf: (entry, name) => zipEntryFile(zip, entry, name, typeFromName(name)),
		}).catch(() => {
			// toasted by useTreeUpload
		});
	};

	return (
		<FilesDialog open={open} onOpenChange={setOpen}>
			<FilesDialogContent size="lg">
				<FilesDialogHeader
					icon={<FileArchive />}
					title="Upload ZIP and extract"
					description="The ZIP is unpacked in your browser: its folders are created here and its files uploaded."
				/>
				<FilesDialogBody className="space-y-3">
					<input
						ref={inputRef}
						type="file"
						accept=".zip,application/zip,application/x-zip-compressed"
						className="hidden"
						onChange={e => {
							void pick(e.target.files?.[0]);
							e.target.value = "";
						}}
					/>
					<div
						{...getRootProps()}
						role="button"
						tabIndex={0}
						onClick={() => inputRef.current?.click()}
						onKeyDown={e => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
						className={cn(
							"cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-colors",
							isDragActive ? "border-primary bg-primary/5" : "border-border hover:border-muted-foreground/40 hover:bg-muted/50"
						)}
					>
						<input {...getInputProps()} />
						{reading ? (
							<Loader2 className="mx-auto mb-2 size-8 animate-spin text-muted-foreground" />
						) : (
							<FileArchive className="mx-auto mb-2 size-8 text-muted-foreground" />
						)}
						<p className="text-sm font-medium">
							{picked ? picked.zip.name : isDragActive ? "Drop the ZIP here" : "Click here or drop a .zip file"}
						</p>
						<p className="text-xs text-muted-foreground">
							{picked ? `${formatFileSize(picked.zip.size)} · click to choose another` : "Its folder structure is kept"}
						</p>
					</div>

					{error && (
						<p role="alert" className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
							<AlertTriangle className="mt-0.5 size-4 shrink-0" />
							{error}
						</p>
					)}
					{inflateMissing && (
						<p role="alert" className="flex items-start gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400">
							<AlertTriangle className="mt-0.5 size-4 shrink-0" />
							This browser can&apos;t unpack compressed ZIP entries. Update it, or use Chrome, Edge, Firefox or Safari 16.4+.
						</p>
					)}

					{picked && plan && (
						<>
							<div className="flex items-center gap-2">
								<Checkbox id="extract-into-folder" checked={intoFolder} onCheckedChange={v => setIntoFolder(!!v)} />
								<Label htmlFor="extract-into-folder" className="text-sm font-normal">
									Extract into a new folder &quot;{folderNameOf(picked.zip)}&quot;
								</Label>
							</div>
							<p className="text-sm" aria-live="polite">
								{nothing ? (
									"Nothing in this ZIP can be extracted."
								) : (
									<>
										Creates <strong>{plan.folders.length.toLocaleString()}</strong>{" "}
										{plan.folders.length === 1 ? "folder" : "folders"} and uploads{" "}
										<strong>{plan.files.length.toLocaleString()}</strong> {plan.files.length === 1 ? "file" : "files"} (
										{formatFileSize(plan.totalBytes)}) here.
									</>
								)}
							</p>
							{preview.length > 0 && (
								<ul className="max-h-52 overflow-y-auto rounded-lg border border-border/60 py-1 text-xs" aria-label="What will be created">
									{preview.slice(0, PREVIEW_LINES).map(line => (
										<li key={line.path} className="flex items-center gap-2 px-3 py-1">
											{line.folder ? (
												<Folder className="size-3.5 shrink-0 text-blue-500" />
											) : (
												<FileIcon className="size-3.5 shrink-0 text-muted-foreground" />
											)}
											<span className="min-w-0 flex-1 truncate" title={line.path}>
												{line.path}
											</span>
											{!line.folder && (
												<span className="shrink-0 tabular-nums text-muted-foreground">{formatFileSize(line.size ?? 0)}</span>
											)}
										</li>
									))}
									{preview.length > PREVIEW_LINES && (
										<li className="px-3 py-1 text-muted-foreground">… and {(preview.length - PREVIEW_LINES).toLocaleString()} more</li>
									)}
								</ul>
							)}
							{skipped.length > 0 && (
								<details className="text-xs text-muted-foreground">
									<summary className="cursor-pointer select-none">
										{skipped.length === 1 ? "1 item is" : `${skipped.length.toLocaleString()} items are`} left out
									</summary>
									<ul className="mt-1 max-h-32 space-y-0.5 overflow-y-auto pl-4">
										{skipped.slice(0, PREVIEW_LINES).map((s, i) => (
											<li key={`${s.path}-${i}`} className="truncate" title={s.path}>
												{s.path} <span className="text-muted-foreground/70">({s.reason})</span>
											</li>
										))}
									</ul>
								</details>
							)}
						</>
					)}
				</FilesDialogBody>
				<FilesDialogFooter>
					<Button variant="outline" onClick={() => setOpen(false)}>
						Cancel
					</Button>
					<Button onClick={extract} disabled={!plan || nothing || inflateMissing || reading}>
						Extract and upload
					</Button>
				</FilesDialogFooter>
			</FilesDialogContent>
		</FilesDialog>
	);
}
