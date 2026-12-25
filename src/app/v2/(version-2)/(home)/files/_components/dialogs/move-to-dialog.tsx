import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Folder, FolderInput, HardDrive, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import { filesApi, isFolderItem, listAllChildren } from "@/app/v2/(version-2)/(home)/files/_lib/drive-walk";
import { FilesDialog, FilesDialogBody, FilesDialogContent, FilesDialogFooter, FilesDialogHeader } from "./files-dialog";

interface MoveToDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** "3 items" or the item's name. */
	what: string;
	/** Where the items are now: moving there does nothing. */
	fromParentId: string;
	/** The selected folders: a folder can't go into itself. */
	excludeIds: Set<string>;
	onMove: (targetId: string, targetName: string) => Promise<void>;
}

type Crumb = { id: string; name: string };

/** "Move to…": browse the storage's folders from My files down and pick one. */
export function MoveToDialog({ open, onOpenChange, what, fromParentId, excludeIds, onMove }: MoveToDialogProps) {
	const { clientPromise, providerId, accountId } = useAccountProvider();
	const [trail, setTrail] = useState<Crumb[]>([{ id: "root", name: "My files" }]);
	const [moving, setMoving] = useState(false);
	const here = trail[trail.length - 1];

	// Its own key under the account's lists (so a refresh or a change refreshes it too), not the list the folder view keeps.
	const { data: folders, isLoading, error } = useQuery({
		queryKey: ["files", providerId, accountId, "move-picker", here.id],
		queryFn: async ({ signal }) =>
			(await listAllChildren(await filesApi(clientPromise), here.id, signal)).filter(isFolderItem),
		enabled: open && !!providerId && !!accountId,
		staleTime: 30_000,
	});

	const setOpen = (isOpen: boolean) => {
		if (moving) return;
		if (!isOpen) setTrail([{ id: "root", name: "My files" }]);
		onOpenChange(isOpen);
	};

	const move = async () => {
		setMoving(true);
		try {
			await onMove(here.id, here.name);
			setTrail([{ id: "root", name: "My files" }]);
			onOpenChange(false);
		} finally {
			setMoving(false);
		}
	};

	const sameFolder = here.id === fromParentId;
	return (
		<FilesDialog open={open} onOpenChange={setOpen}>
			<FilesDialogContent size="md">
				<FilesDialogHeader icon={<FolderInput />} title={`Move ${what}`} description="Choose the folder to move to." />
				<nav className="flex flex-wrap items-center gap-0.5 border-b border-border/60 px-5 py-2 text-xs" aria-label="Folder">
					{trail.map((crumb, i) => (
						<span key={`${crumb.id}-${i}`} className="flex items-center gap-0.5">
							{i > 0 && <ChevronRight className="size-3 text-muted-foreground" />}
							<button
								type="button"
								disabled={moving || i === trail.length - 1}
								onClick={() => setTrail(trail.slice(0, i + 1))}
								className={cn(
									"rounded px-1 py-0.5",
									i === trail.length - 1 ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground"
								)}
							>
								{i === 0 ? (
									<span className="flex items-center gap-1">
										<HardDrive className="size-3" />
										{crumb.name}
									</span>
								) : (
									crumb.name
								)}
							</button>
						</span>
					))}
				</nav>
				<FilesDialogBody className="h-72 px-2 py-2">
					{isLoading && (
						<div className="flex h-full items-center justify-center text-muted-foreground">
							<Loader2 className="size-4 animate-spin" />
						</div>
					)}
					{error && <p className="px-3 py-2 text-sm text-destructive">Couldn&apos;t load the folders. Please try again.</p>}
					{!isLoading && !error && folders?.length === 0 && (
						<p className="px-3 py-8 text-center text-xs text-muted-foreground">No folders here</p>
					)}
					<ul className="flex flex-col gap-0.5">
						{folders?.map(folder => {
							const excluded = excludeIds.has(folder.id);
							return (
								<li key={folder.id}>
									<button
										type="button"
										disabled={excluded || moving}
										onClick={() => setTrail([...trail, { id: folder.id, name: folder.name }])}
										title={excluded ? "A folder can't be moved into itself" : undefined}
										className="flex h-9 w-full items-center gap-2.5 rounded-lg px-3 text-left text-[13px] transition-colors hover:bg-accent/50 disabled:cursor-not-allowed disabled:opacity-40"
									>
										<Folder className="size-4 shrink-0 text-blue-500" />
										<span className="min-w-0 flex-1 truncate">{folder.name}</span>
										<ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
									</button>
								</li>
							);
						})}
					</ul>
				</FilesDialogBody>
				<FilesDialogFooter>
					<Button variant="outline" onClick={() => setOpen(false)} disabled={moving}>
						Cancel
					</Button>
					<Button onClick={() => void move()} disabled={moving || sameFolder} title={sameFolder ? "The items are already here" : undefined}>
						{moving ? "Moving…" : `Move to "${here.name}"`}
					</Button>
				</FilesDialogFooter>
			</FilesDialogContent>
		</FilesDialog>
	);
}
