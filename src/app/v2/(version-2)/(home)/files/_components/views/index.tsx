import { useMemo, useState, type ReactNode } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { Clock, Loader2, Search, Share2, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FileTable } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/file-browser";
import { ServiceUnavailable } from "@/app/v2/(version-2)/(home)/files/_components/service-unavailable";
import { useAccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import { usePinnedFiles } from "@/app/v2/(version-2)/(home)/files/_hooks/useDriveOps";
import { NotSupported, useFileSearch, useRecentFiles, useSharedByMe, type SearchModified } from "@/app/v2/(version-2)/(home)/files/_hooks/useDriveViews";
import { FILTER_GROUPS } from "@/app/v2/(version-2)/(home)/files/_lib/file-types";
import type { DashboardSearch, DriveView } from "@/app/v2/(version-2)/(home)/files/_lib/views";
import type { File } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { TrashView } from "./trash-view";
import { PhotosView } from "./photos-view";
import { NotSupportedHere, ViewEmpty } from "./view-empty";

/** The list under the header for a view (?view=): Recent, Starred, Photos & videos, Trash or search results. */
export function DriveViewBody({ view }: { view: DriveView }) {
	switch (view) {
		case "recent":
			return <RecentView />;
		case "starred":
			return <StarredView />;
		case "photos":
			return <PhotosView />;
		case "shared-by-me":
			return <SharedByMeView />;
		case "trash":
			return <TrashView />;
		case "search":
			return <SearchView />;
	}
}

function RecentView() {
	const { files, isLoading, error, refetch, supported } = useRecentFiles();
	// Only files opened on this device are known without the service: show them even then.
	if (!supported && files.length === 0) return <NotSupportedHere what="Recent" />;
	if (error && !(error instanceof NotSupported) && files.length === 0) return <ServiceUnavailable onRetry={() => void refetch()} />;
	return (
		<FileTable
			files={files}
			isLoading={isLoading && files.length === 0}
			refetch={() => void refetch()}
			error={null}
			list={{
				key: "@recent",
				keepOrder: true,
				label: "Opened on this device or changed lately",
				empty: (
					<ViewEmpty icon={<Clock />} title="Nothing recent yet">
						Files you open or change show up here.
					</ViewEmpty>
				),
			}}
		/>
	);
}

function StarredView() {
	const { accountId } = useAccountProvider();
	const { data, isLoading, error, refetch } = usePinnedFiles();
	// The pins API keeps a name and type; the rest of the item is not known here.
	const files = useMemo(
		() =>
			(data ?? [])
				.filter(p => p.accountId === accountId)
				.map(
					p =>
						({
							id: p.fileId,
							name: p.name,
							mimeType: p.mimeType ?? (p.type === "folder" ? "folder" : ""),
							type: p.type === "folder" ? "folder" : "file",
							size: 0,
							parentId: "",
							createdTime: "",
							modifiedTime: "",
						}) as File
				),
		[data, accountId]
	);
	if (error && files.length === 0) return <ServiceUnavailable onRetry={() => void refetch()} />;
	return (
		<FileTable
			files={files}
			isLoading={isLoading}
			refetch={() => void refetch()}
			error={null}
			list={{
				key: "@starred",
				empty: (
					<ViewEmpty icon={<Star />} title="Nothing starred yet">
						Use &quot;Add to Starred&quot; in a file&apos;s menu to keep it here.
					</ViewEmpty>
				),
			}}
		/>
	);
}

function SharedByMeView() {
	const { data, isLoading, error, refetch, supported } = useSharedByMe();
	const files = data ?? [];
	if (!supported) return <NotSupportedHere what="Shared by me" />;
	if (error && files.length === 0) return <ServiceUnavailable onRetry={() => void refetch()} />;
	return (
		<FileTable
			files={files}
			isLoading={isLoading && files.length === 0}
			refetch={() => void refetch()}
			error={null}
			list={{
				key: "@shared-by-me",
				keepOrder: true,
				label: "Shared with people or with a link, newest first",
				empty: (
					<ViewEmpty icon={<Share2 />} title="Nothing shared yet">
						Use Share in a file&apos;s or folder&apos;s menu to give people or a link access. It shows up here.
					</ViewEmpty>
				),
			}}
		/>
	);
}

const MODIFIED: { value: SearchModified; label: string }[] = [
	{ value: "", label: "Any time" },
	{ value: "today", label: "Today" },
	{ value: "7d", label: "Last 7 days" },
	{ value: "30d", label: "Last 30 days" },
	{ value: "year", label: "This year" },
];

const PAGE = 200;

function SearchView() {
	const search = useSearch({ from: "/_protected/dashboard/$providerSlug/$accountId" }) as DashboardSearch;
	const navigate = useNavigate({ from: "/dashboard/$providerSlug/$accountId" });
	const filters = { q: search.q ?? "", type: search.stype ?? "", modified: (search.mod ?? "") as SearchModified };
	const [limit, setLimit] = useState(PAGE);
	const { data, isLoading, isFetching, error, refetch, more, active } = useFileSearch(filters, limit);
	const set = (next: Partial<DashboardSearch>) => void navigate({ search: { ...search, ...next } });

	const chips = (
		<div className="flex flex-wrap items-center gap-1.5 border-b border-border/40 px-3 py-2" role="group" aria-label="Search filters">
			<select
				aria-label="Type"
				value={filters.type}
				onChange={e => set({ stype: e.target.value || undefined })}
				className={cn(CHIP, filters.type && CHIP_ON)}
			>
				<option value="">Any type</option>
				{FILTER_GROUPS.map(g => (
					<option key={g.group} value={g.group}>
						{g.label}
					</option>
				))}
			</select>
			<select
				aria-label="Modified"
				value={filters.modified}
				onChange={e => set({ mod: e.target.value || undefined })}
				className={cn(CHIP, filters.modified && CHIP_ON)}
			>
				{MODIFIED.map(m => (
					<option key={m.value} value={m.value}>
						{m.value ? `Modified: ${m.label.toLowerCase()}` : "Modified: any time"}
					</option>
				))}
			</select>
			{isFetching && <Loader2 className="size-3.5 animate-spin text-muted-foreground" aria-label="Searching" />}
		</div>
	);

	let body: ReactNode;
	if (!active) {
		body = (
			<ViewEmpty icon={<Search />} title="Search this storage">
				Type a name in the search box, or pick a type or a date above.
			</ViewEmpty>
		);
	} else if (error instanceof NotSupported) {
		body = <NotSupportedHere what="Search" />;
	} else if (error && !data) {
		body = <ServiceUnavailable onRetry={() => void refetch()} />;
	} else {
		body = (
			<div className="flex h-full min-h-0 flex-col">
				<div className="min-h-0 flex-1">
					<FileTable
						files={data ?? []}
						isLoading={isLoading}
						refetch={() => void refetch()}
						error={null}
						list={{
							key: `@search:${filters.q}:${filters.type}:${filters.modified}`,
							label: filters.q ? `Results for "${filters.q}"` : "Results",
							empty: (
								<ViewEmpty icon={<Search />} title="No matching files">
									Try another name, or fewer filters.
								</ViewEmpty>
							),
						}}
					/>
				</div>
				{more && (
					<div className="flex shrink-0 justify-center border-t border-border/40 py-2">
						<Button variant="outline" size="sm" className="h-8 rounded-lg text-xs" disabled={isFetching} onClick={() => setLimit(l => l + PAGE)}>
							{isFetching ? "Searching…" : "Search further"}
						</Button>
					</div>
				)}
			</div>
		);
	}

	return (
		<div className="flex h-full min-h-0 flex-col">
			{chips}
			<div className="min-h-0 flex-1">{body}</div>
		</div>
	);
}

const CHIP =
	"h-7 cursor-pointer rounded-full border border-border/60 bg-background px-2.5 text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const CHIP_ON = "border-primary/40 bg-primary/10 text-foreground";
