import { useMemo } from "react";
import { format, isToday, isYesterday } from "date-fns";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { ImageIcon, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { File } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { DownloadProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/download-provider";
import { ServiceUnavailable } from "@/app/v2/(version-2)/(home)/files/_components/service-unavailable";
import { SharedMark } from "@/app/v2/(version-2)/(home)/files/_components/common/shared-mark";
import { FileThumb } from "@/app/v2/(version-2)/(home)/files/_components/common/file-thumb";
import { getModernFileIcon } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/file-browser";
import { FileViewer } from "@/app/v2/(version-2)/(home)/files/_components/viewer/file-viewer";
import { NotSupported, useGallery } from "@/app/v2/(version-2)/(home)/files/_hooks/useDriveViews";
import type { DashboardSearch } from "@/app/v2/(version-2)/(home)/files/_lib/views";
import { NotSupportedHere, ViewEmpty } from "./view-empty";

/** "Today", "Yesterday", "Monday, March 4", or "March 4, 2023" for another year. */
function dayLabel(date: Date, now = new Date()): string {
	if (isToday(date)) return "Today";
	if (isYesterday(date)) return "Yesterday";
	if (date.getFullYear() === now.getFullYear()) return format(date, "EEEE, MMMM d");
	return format(date, "MMMM d, yyyy");
}

/** The items by day, newest first (the gallery comes sorted). */
function groupByDay(files: File[]): { label: string; key: string; files: File[] }[] {
	const groups: { label: string; key: string; files: File[] }[] = [];
	for (const file of files) {
		const time = Date.parse(file.modifiedTime ?? file.createdTime ?? "");
		const date = Number.isFinite(time) ? new Date(time) : null;
		const key = date ? format(date, "yyyy-MM-dd") : "unknown";
		const last = groups[groups.length - 1];
		if (last?.key === key) last.files.push(file);
		else groups.push({ key, label: date ? dayLabel(date) : "No date", files: [file] });
	}
	return groups;
}

/** Photos & videos: every image and video of the storage, as thumbnails by day, opening in the viewer. */
export function PhotosView() {
	const { data, isLoading, error, refetch, isFetching } = useGallery();
	const navigate = useNavigate({ from: "/dashboard/$providerSlug/$accountId" });
	const search = useSearch({ from: "/_protected/dashboard/$providerSlug/$accountId" }) as DashboardSearch;
	const files = useMemo(() => data ?? [], [data]);
	const groups = useMemo(() => groupByDay(files), [files]);

	if (error instanceof NotSupported) return <NotSupportedHere what="Photos & videos" />;
	if (error && !data) return <ServiceUnavailable onRetry={() => void refetch()} />;

	return (
		<DownloadProvider>
			<div className="flex h-full min-h-0 flex-col">
				<div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border/40 px-3 text-xs text-muted-foreground">
					<span className="truncate">
						{files.length > 0 && `${files.length.toLocaleString()} ${files.length === 1 ? "item" : "items"} · `}Images and videos from
						every folder
					</span>
					<Button
						variant="ghost"
						size="sm"
						className="h-7 w-7 rounded-lg px-0 text-muted-foreground"
						onClick={() => void refetch()}
						disabled={isFetching}
						title="Refresh"
					>
						<RefreshCw className={cn("size-3.5", isFetching && "animate-spin")} />
						<span className="sr-only">Refresh</span>
					</Button>
				</div>
				<div className="h-0 min-h-0 flex-1 overflow-auto px-3 pb-6">
					{isLoading && files.length === 0 && (
						<div className="flex justify-center py-16 text-muted-foreground">
							<Loader2 className="size-5 animate-spin" />
						</div>
					)}
					{!isLoading && files.length === 0 && (
						<ViewEmpty icon={<ImageIcon />} title="No photos or videos yet">
							Images and videos you upload anywhere in this storage show up here.
						</ViewEmpty>
					)}
					{groups.map(group => (
						<section key={group.key} aria-label={group.label} className="pt-4">
							<h2 className="sticky top-0 z-10 bg-background/95 py-1.5 text-xs font-medium text-muted-foreground backdrop-blur">
								{group.label}
							</h2>
							<ul className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-1 sm:grid-cols-[repeat(auto-fill,minmax(9rem,1fr))]">
								{group.files.map(file => (
									<li key={file.id}>
										<button
											type="button"
											onClick={() => void navigate({ search: { ...search, id: file.id } })}
											title={file.name}
											className="group relative block aspect-square w-full overflow-hidden rounded-lg bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
										>
											<FileThumb
												file={file}
												size={320}
												className="size-full"
												imgClassName="transition-transform duration-200 group-hover:scale-[1.03]"
												fallback={
													<span className="flex flex-col items-center gap-1 px-2 text-center [&_svg]:!size-8">
														{getModernFileIcon(file.mimeType, file.name)}
														<span className="line-clamp-2 text-[11px] text-muted-foreground">{file.name}</span>
													</span>
												}
											/>
											<SharedMark item={file} className="absolute right-1.5 top-1.5 rounded-full bg-black/50 p-1 text-white" />
										</button>
									</li>
								))}
							</ul>
						</section>
					))}
				</div>
			</div>
			<FileViewer files={files} />
		</DownloadProvider>
	);
}
