import { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Download, ExternalLink, FileQuestion, Info, Loader2, Share2, Star, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatFileSize, type File } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { useAccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import { getModernFileIcon } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/file-browser";
import { useFileItemActions } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/file-browser/use-file-item-actions";
import { useGetFile } from "@/app/v2/(version-2)/(home)/files/_hooks/useFileOperations";
import { recordOpened } from "@/app/v2/(version-2)/(home)/files/_hooks/useDriveViews";
import { LIST_FIELDS } from "@/app/v2/(version-2)/(home)/files/_lib/drive-walk";
import type { DashboardSearch } from "@/app/v2/(version-2)/(home)/files/_lib/views";
import { useFileSource, viewKindOf } from "./use-file-source";
import { ImageStage } from "./image-stage";
import { CodeView } from "./code-view";

// The file viewer: full screen over the list, opened by ?id= (so a file has a link, and Back closes it). Previous and
// next go through the list it was opened from (← →), Esc closes. Images zoom, pan and rotate; video and audio stream
// (Range) without downloading the file first; PDFs use the browser's own viewer; text and code up to 2 MB are shown
// highlighted; anything else gets a card with Download. Star, Share, Details, Download and Delete are the item's
// own actions.

export function FileViewer({ files }: { files: File[] }) {
	const search = useSearch({ from: "/_protected/dashboard/$providerSlug/$accountId" }) as DashboardSearch;
	const id = search.id;
	if (!id) return null;
	const index = files.findIndex(f => f.id === id);
	if (index >= 0) return <ViewerFrame key={id} file={files[index]} files={files} index={index} />;
	return <FetchedViewer key={id} id={id} files={files} />;
}

/** A link to a file that isn't in the list on screen (a deep link, a long folder): the file is asked for. */
function FetchedViewer({ id, files }: { id: string; files: File[] }) {
	const { data, isLoading, error } = useGetFile({ fileId: id, returnedValues: LIST_FIELDS });
	const close = useCloseViewer();
	const file = data && typeof data === "object" && "id" in data ? (data as File) : null;
	if (file) return <ViewerFrame file={file} files={files} index={-1} />;
	return (
		<Shell onClose={close} title={isLoading ? "Opening…" : "File not found"}>
			<div className="flex size-full items-center justify-center text-white/70">
				{isLoading ? (
					<Loader2 className="size-6 animate-spin" />
				) : (
					<p className="text-sm">{error ? "This file couldn't be opened. It may have been moved or deleted." : null}</p>
				)}
			</div>
		</Shell>
	);
}

function useCloseViewer() {
	const navigate = useNavigate({ from: "/dashboard/$providerSlug/$accountId" });
	const search = useSearch({ from: "/_protected/dashboard/$providerSlug/$accountId" }) as DashboardSearch;
	return () => void navigate({ search: { ...search, id: undefined } });
}

function ViewerFrame({ file, files, index }: { file: File; files: File[]; index: number }) {
	const navigate = useNavigate({ from: "/dashboard/$providerSlug/$accountId" });
	const search = useSearch({ from: "/_protected/dashboard/$providerSlug/$accountId" }) as DashboardSearch;
	const { providerId, accountId } = useAccountProvider();
	const actions = useFileItemActions(file);
	const close = useCloseViewer();
	const [attempt, setAttempt] = useState(0);
	const source = useFileSource(file, attempt);
	const kind = viewKindOf(file);

	const go = (to: number) => {
		const next = files[to];
		if (next) void navigate({ search: { ...search, id: next.id }, replace: true });
	};
	const prev = index > 0 ? () => go(index - 1) : undefined;
	const next = index >= 0 && index < files.length - 1 ? () => go(index + 1) : undefined;

	useEffect(() => {
		void recordOpened(providerId, accountId, file);
	}, [providerId, accountId, file]);

	// ← → between the files of the list (not while typing, or while a dialog of the viewer is open).
	const keys = useRef({ prev, next });
	useLayoutEffect(() => {
		keys.current = { prev, next };
	});
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
			const target = e.target as HTMLElement | null;
			if (target?.closest("input, textarea, select, [contenteditable=true], video, audio")) return;
			if (document.querySelectorAll("[role=dialog]").length > 1) return;
			if (e.key === "ArrowLeft") keys.current.prev?.();
			if (e.key === "ArrowRight") keys.current.next?.();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, []);

	let body: React.ReactNode;
	if (source.state === "loading") {
		body = <Loader2 className="size-6 animate-spin text-white/70" aria-label="Loading" />;
	} else if (source.state === "error") {
		body = <Card file={file} message={source.message} onDownload={actions.download} />;
	} else if (source.state === "none") {
		body =
			source.reason === "google" ? (
				<Card file={file} message="Google Docs, Sheets and Slides open in Google Drive.">
					{file.webViewLink && (
						<Button onClick={() => window.open(file.webViewLink, "_blank", "noopener")}>
							<ExternalLink /> Open in Google Drive
						</Button>
					)}
				</Card>
			) : (
				<Card
					file={file}
					message={source.reason === "too-large" ? "This file is too large to preview here." : "There's no preview for this kind of file."}
					onDownload={actions.download}
				/>
			);
	} else if (source.state === "text") {
		body = <CodeView name={file.name} text={source.text} truncated={source.truncated} />;
	} else if (kind === "image") {
		body = <ImageStage key={source.url} src={source.url} alt={file.name} />;
	} else if (kind === "video") {
		body = (
			<video
				key={source.url}
				src={source.url}
				controls
				autoPlay
				playsInline
				className="max-h-full max-w-full"
				// A stream URL lives 15 minutes: ask for a new one once when it stops working.
				onError={() => attempt < 1 && setAttempt(a => a + 1)}
			/>
		);
	} else if (kind === "audio") {
		body = (
			<div className="flex w-full max-w-md flex-col items-center gap-6">
				<div className="flex size-24 items-center justify-center rounded-3xl bg-white/10 [&_svg]:!size-10">
					{getModernFileIcon(file.mimeType, file.name)}
				</div>
				<audio key={source.url} src={source.url} controls autoPlay className="w-full" onError={() => attempt < 1 && setAttempt(a => a + 1)} />
			</div>
		);
	} else {
		// PDF: the browser's own viewer.
		body = <iframe key={source.url} src={source.url} title={file.name} className="size-full rounded-none border-0 bg-white" />;
	}

	return (
		<Shell
			onClose={close}
			title={file.name}
			subtitle={[index >= 0 && files.length > 1 ? `${index + 1} of ${files.length}` : "", Number(file.size) ? formatFileSize(Number(file.size)) : ""]
				.filter(Boolean)
				.join(" · ")}
			actions={
				<>
					<ToolButton label={actions.isPinned ? "Remove from Starred" : "Add to Starred"} onClick={actions.togglePin}>
						<Star className={cn(actions.isPinned && "fill-amber-400 text-amber-400")} />
					</ToolButton>
					<ToolButton label="Share" onClick={actions.share}>
						<Share2 />
					</ToolButton>
					<ToolButton label="Details" onClick={actions.details}>
						<Info />
					</ToolButton>
					<ToolButton label="Download" onClick={actions.download}>
						<Download />
					</ToolButton>
					<ToolButton label="Delete" onClick={actions.remove}>
						<Trash2 />
					</ToolButton>
				</>
			}
		>
			<div className={cn("flex size-full items-center justify-center", kind === "pdf" || source.state === "text" ? "p-0" : "p-4 sm:p-8")}>{body}</div>
			{prev && <NavButton side="left" label="Previous file" onClick={prev} />}
			{next && <NavButton side="right" label="Next file" onClick={next} />}
			{actions.dialogs}
		</Shell>
	);
}

function Shell({
	onClose,
	title,
	subtitle,
	actions,
	children,
}: {
	onClose: () => void;
	title: string;
	subtitle?: string;
	actions?: React.ReactNode;
	children: React.ReactNode;
}) {
	return (
		<DialogPrimitive.Root open onOpenChange={open => !open && onClose()}>
			<DialogPrimitive.Portal>
				<DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/90 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
				<DialogPrimitive.Content
					className="fixed inset-0 z-50 flex flex-col text-white outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0"
					aria-describedby={undefined}
					onOpenAutoFocus={e => e.preventDefault()}
				>
					<header className="flex h-14 shrink-0 items-center gap-2 bg-gradient-to-b from-black/70 to-transparent px-2 sm:px-4">
						<DialogPrimitive.Close asChild>
							<Button variant="ghost" size="icon" className="size-9 rounded-lg text-white hover:bg-white/15 hover:text-white" title="Close (Esc)">
								<X className="size-5" />
								<span className="sr-only">Close</span>
							</Button>
						</DialogPrimitive.Close>
						<div className="min-w-0 flex-1">
							<DialogPrimitive.Title className="truncate text-sm font-medium">{title}</DialogPrimitive.Title>
							{subtitle && <p className="truncate text-xs text-white/60">{subtitle}</p>}
						</div>
						<div className="flex shrink-0 items-center gap-0.5">{actions}</div>
					</header>
					<div className="relative min-h-0 flex-1">{children}</div>
				</DialogPrimitive.Content>
			</DialogPrimitive.Portal>
		</DialogPrimitive.Root>
	);
}

function ToolButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
	return (
		<Button
			variant="ghost"
			size="icon"
			className="size-9 rounded-lg text-white hover:bg-white/15 hover:text-white [&_svg]:size-[18px]"
			onClick={onClick}
			title={label}
		>
			{children}
			<span className="sr-only">{label}</span>
		</Button>
	);
}

function NavButton({ side, label, onClick }: { side: "left" | "right"; label: string; onClick: () => void }) {
	const Icon = side === "left" ? ChevronLeft : ChevronRight;
	return (
		<button
			type="button"
			onClick={onClick}
			title={`${label} (${side === "left" ? "←" : "→"})`}
			className={cn(
				"absolute top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur transition-colors hover:bg-black/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
				side === "left" ? "left-2 sm:left-4" : "right-2 sm:right-4"
			)}
		>
			<Icon className="size-6" />
			<span className="sr-only">{label}</span>
		</button>
	);
}

/** No preview: the file's icon, name, size, why, and Download. */
function Card({
	file,
	message,
	onDownload,
	children,
}: {
	file: File;
	message: string;
	onDownload?: () => void;
	children?: React.ReactNode;
}) {
	return (
		<div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-8 text-center">
			<div className="flex size-16 items-center justify-center rounded-2xl bg-white/10 [&_svg]:!size-8">
				{getModernFileIcon(file.mimeType, file.name) ?? <FileQuestion />}
			</div>
			<div className="min-w-0 max-w-full">
				<p className="truncate text-sm font-medium">{file.name}</p>
				{Number(file.size) > 0 && <p className="text-xs text-white/60">{formatFileSize(Number(file.size))}</p>}
			</div>
			<p className="text-sm text-white/70">{message}</p>
			<div className="flex flex-wrap justify-center gap-2">
				{children}
				{onDownload && (
					<Button variant="secondary" onClick={onDownload}>
						<Download /> Download
					</Button>
				)}
			</div>
		</div>
	);
}
