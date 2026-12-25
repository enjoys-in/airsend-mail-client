import { FilesDialog, FilesDialogBody, FilesDialogContent, FilesDialogHeader } from "./files-dialog";
import { getModernFileIcon } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/file-browser";
import { useSharedWithMe } from "@/app/v2/(version-2)/(home)/files/_hooks/useShares";
import { Button } from "@/components/ui/button";
import { formatFileSize } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { Download, RefreshCw, Users } from "lucide-react";
import { format } from "date-fns";

/** Files other people shared with me (from the Files app and from workspace chats and teams). */
export function SharedWithMeDialog({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
	const { list, download } = useSharedWithMe(isOpen);
	const items = list.data ?? [];
	return (
		<FilesDialog open={isOpen} onOpenChange={open => !open && onClose()}>
			<FilesDialogContent size="xl">
				<FilesDialogHeader
					icon={<Users />}
					title="Shared with me"
					description="Files people in your organization shared with you."
					actions={
						<Button variant="ghost" size="icon" className="size-8 shrink-0" onClick={() => void list.refetch()} title="Refresh">
							<RefreshCw className={list.isFetching ? "animate-spin" : undefined} />
						</Button>
					}
				/>
				<FilesDialogBody className="max-h-[60vh] space-y-1 px-3">
					{list.isLoading && <p className="text-muted-foreground px-2 text-sm">Loading…</p>}
					{list.error && <p className="text-destructive px-2 text-sm">{list.error.message}</p>}
					{!list.isLoading && !list.error && !items.length && (
						<p className="text-muted-foreground px-2 text-sm">Nothing has been shared with you yet.</p>
					)}
					{items.map(item => (
						<div key={item.id} className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-accent/60">
							{getModernFileIcon(item.mimeType, item.name)}
							<div className="min-w-0 flex-1">
								<p className="truncate text-sm">{item.name}</p>
								<p className="text-muted-foreground text-xs">
									{formatFileSize(item.size)} · {item.sharedBy} · {format(new Date(item.createdAt), "MMM d, yyyy")}
								</p>
							</div>
							<Button
								variant="ghost"
								size="icon"
								className="size-8 shrink-0"
								title="Download"
								disabled={download.isPending && download.variables?.id === item.id}
								onClick={() => download.mutate(item)}
							>
								<Download />
							</Button>
						</div>
					))}
				</FilesDialogBody>
			</FilesDialogContent>
		</FilesDialog>
	);
}
