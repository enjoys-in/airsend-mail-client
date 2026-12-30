import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format, formatDistanceToNow } from "date-fns";
import { Activity, Globe, Lock, Users } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatFileSize, type File } from "../../_packages/shared";
import { useAccountProvider } from "../providers/account-provider";
import { getModernFileIcon } from "../dashboard/file-browser";
import { FileThumb } from "../common/file-thumb";
import { useBreadcrumbPath } from "../../_hooks/useBreadcrumb";
import { useShareLinks, useSharePeople, type ShareAccess } from "../../_hooks/useShares";
import { filesApi } from "../../_lib/drive-walk";
import { FILTER_GROUPS, fileGroupOf } from "../../_lib/file-types";
import { useTags } from "../../_hooks/useTags";
import { FileTags } from "../dashboard/file-browser/file-tags";

// Details, as a side panel like Drive's: what the item is, where it is, who made it, who can open it and what happened
// to it lately. GET /api/files/details (a newer service) answers all of it; an older one gets what the list knows,
// the folder path and the share lists.

interface Activity {
	id: string;
	action: "upload" | "create_folder" | "rename" | "move" | "share" | "trash" | "restore";
	actor: string;
	name: string;
	detail?: { from?: string; to?: string; via?: "link" | "people"; with?: string[]; role?: string };
	at: string;
}

interface Details {
	file: File;
	createdBy: { email: string; name: string | null } | null;
	storage: { providerId: string; accountId: string; nickname: string | null; owner: string | null };
	access: ShareAccess;
	activity: Activity[];
}

function useDetails(fileId: string, open: boolean) {
	const { clientPromise, providerId, accountId } = useAccountProvider();
	return useQuery({
		queryKey: ["fileDetails", providerId, accountId, fileId],
		queryFn: async ({ signal }) => {
			const api = await filesApi(clientPromise);
			if (!api.details?.$get) return null;
			const res: Response = await api.details.$get({ query: { fileId } }, { init: { signal } });
			if (!res.ok) return null; // an older service (404), or the item is gone: the list's own data is shown
			return (await res.json()) as Details;
		},
		enabled: open && !!providerId && !!accountId,
		staleTime: 15_000,
	});
}

const when = (iso?: string | null) => (iso ? format(new Date(iso), "MMM d, yyyy · HH:mm") : "—");

function activityText(a: Activity): string {
	switch (a.action) {
		case "upload":
			return "uploaded it";
		case "create_folder":
			return "created it";
		case "rename":
			return a.detail?.from ? `renamed it from "${a.detail.from}"` : "renamed it";
		case "move":
			return "moved it";
		case "share":
			return a.detail?.via === "link"
				? "shared a link"
				: `shared it with ${a.detail?.with?.join(", ") || "people"}`;
		case "trash":
			return "moved it to the trash";
		case "restore":
			return "restored it";
		default:
			return a.action;
	}
}

export function FileDetailsPanel({ isOpen, onClose, file, isFolder }: { isOpen: boolean; onClose: () => void; file: File; isFolder: boolean }) {
	const { data: details } = useDetails(file.id, isOpen);
	const item = details?.file ?? file;
	const { data: crumbs } = useBreadcrumbPath(isOpen && item.parentId && item.parentId !== "root" ? item.parentId : "");
	// An older service: the share lists stand in for the access summary.
	const people = useSharePeople(file.id, isOpen && details === null).list;
	const links = useShareLinks(file.id, isOpen && details === null).list;
	const access = details?.access;
	const peopleList = access?.people ?? people.data ?? [];
	const linkList = access?.links ?? links.data ?? [];
	const group = fileGroupOf(item);
	const typeLabel = isFolder ? "Folder" : (FILTER_GROUPS.find(g => g.group === group)?.label.replace(/s$/, "") ?? "File");
	const location = ["My files", ...(crumbs ?? []).map(c => c.name)].join(" / ");

	const rows: [string, string][] = [
		["Type", `${typeLabel}${!isFolder && item.mimeType ? ` (${item.mimeType})` : ""}`],
		["Size", isFolder ? "—" : formatFileSize(Number(item.size ?? 0))],
		["Location", location],
		...(details?.createdBy ? ([["Owner", details.createdBy.name ? `${details.createdBy.name} (${details.createdBy.email})` : details.createdBy.email]] as [string, string][]) : []),
		...(details?.storage.owner ? ([["Storage", details.storage.owner]] as [string, string][]) : []),
		["Created", when(item.createdTime)],
		["Modified", when(item.modifiedTime)],
	];

	return (
		<Sheet open={isOpen} onOpenChange={open => !open && onClose()}>
			<SheetContent side="right" className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-sm">
				<SheetHeader className="space-y-3 border-b border-border/60 p-5 text-left">
					<FileThumb
						file={item}
						size={480}
						className="h-36 w-full rounded-xl bg-muted/40"
						fallback={<span className="[&_svg]:!size-12">{getModernFileIcon(isFolder ? "folder" : item.mimeType, item.name)}</span>}
					/>
					<SheetTitle className="break-all text-base">{item.name}</SheetTitle>
					<SheetDescription className="sr-only">Details of {item.name}</SheetDescription>
				</SheetHeader>

				<section className="space-y-2 border-b border-border/60 p-5" aria-labelledby="details-access">
					<h3 id="details-access" className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
						<Users className="size-3.5" /> Who has access
					</h3>
					<p className="flex items-center gap-2 text-sm">
						{linkList.length > 0 ? <Globe className="size-4 text-emerald-600" /> : <Lock className="size-4 text-muted-foreground" />}
						{linkList.length > 0
							? `Anyone with the link${linkList.some(l => l.passwordProtected) ? " and the password" : ""}`
							: `Restricted${access?.organization?.name ? ` to ${access.organization.name}` : ""}`}
					</p>
					{peopleList.length > 0 && (
						<ul className="space-y-1 text-sm">
							{peopleList.map(p => (
								<li key={p.id} className="flex items-center justify-between gap-2">
									<span className="truncate">{p.sharedWith}</span>
									{/* People are viewers (an older "editor" share granted nothing more). */}
									{p.role && <span className="shrink-0 text-xs text-muted-foreground">Viewer</span>}
								</li>
							))}
						</ul>
					)}
				</section>

				<dl className="grid grid-cols-[5.5rem_1fr] gap-x-3 gap-y-2.5 border-b border-border/60 p-5 text-sm">
					{rows.map(([label, value]) => (
						<div key={label} className="contents">
							<dt className="text-muted-foreground">{label}</dt>
							<dd className="break-words">{value}</dd>
						</div>
					))}
					{/* Editable here: the Tags column of the details table is hidden on phones and in list/grid views */}
					<div className="contents">
						<dt className="pt-1 text-muted-foreground">Tags</dt>
						<dd className="min-w-0">
							<DetailsTags file={file} />
						</dd>
					</div>
				</dl>

				{details && (
					<section className="space-y-3 p-5" aria-labelledby="details-activity">
						<h3 id="details-activity" className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
							<Activity className="size-3.5" /> Activity
						</h3>
						{details.activity.length === 0 ? (
							<p className="text-sm text-muted-foreground">No activity recorded yet.</p>
						) : (
							<ol className="space-y-2.5">
								{details.activity.map(a => (
									<li key={a.id} className="text-sm">
										<p>
											<span className="font-medium">{a.actor}</span> {activityText(a)}
										</p>
										<p className="text-xs text-muted-foreground" title={when(a.at)}>
											{formatDistanceToNow(new Date(a.at), { addSuffix: true })}
										</p>
									</li>
								))}
							</ol>
						)}
					</section>
				)}
			</SheetContent>
		</Sheet>
	);
}

/** The file's tags with add/remove. Only mounted while the panel is open (the panel exists for every row). */
function DetailsTags({ file }: { file: File }) {
	const { tags } = useTags(file.parentId ?? undefined);
	const queryClient = useQueryClient();
	return (
		<FileTags
			file={file}
			availableTags={tags ?? []}
			refetch={() => void queryClient.invalidateQueries({ queryKey: ["files"] })}
		/>
	);
}
