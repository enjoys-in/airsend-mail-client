import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UpdateTagDialog } from "@/app/v2/(version-2)/(home)/files/_components/dialogs/update-tag-dialog";
import { DeleteTagDialog } from "@/app/v2/(version-2)/(home)/files/_components/dialogs/delete-tag-dialog";
import { CreateTagDialog } from "@/app/v2/(version-2)/(home)/files/_components/dialogs/create-tag-dialog";
import { MoreHorizontal, Pencil, Plus, Tag as TagIcon, Trash2 } from "lucide-react";
import { useTags } from "@/app/v2/(version-2)/(home)/files/_hooks/useTags";
import type { Tag } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { ShowMoreList, SidebarEmpty, SidebarSection, SidebarSkeletonRows, sidebarRowClass } from "./sidebar-ui";
import {
	MENU_CONTENT,
	MENU_ITEM,
	MENU_ITEM_DANGER,
	MENU_SEPARATOR,
} from "@/app/v2/(version-2)/(home)/files/_components/dashboard/file-browser/menu-styles";

/** Every tag, nested ones included, as one flat list (the sidebar has no nested menus). */
function flatten(tags: Tag[]): Tag[] {
	return tags.flatMap(tag => [tag, ...(tag.children ? flatten(tag.children) : [])]);
}

// TODO: add keyboard shortcuts
export default function TagMenu() {
	const { tags, isLoading, error, createTag, updateTag, deleteTag } = useTags();
	const [isCreateDialogOpen, setCreateDialogOpen] = useState(false);
	const [isUpdateDialogOpen, setUpdateDialogOpen] = useState(false);
	const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
	const [selectedTag, setSelectedTag] = useState<Tag | null>(null);
	const [initialParentId, setInitialParentId] = useState<string | undefined>(undefined);

	const openCreateDialog = (parentId?: string) => {
		setInitialParentId(parentId);
		setCreateDialogOpen(true);
	};

	const openUpdateDialog = (tag: Tag) => {
		setSelectedTag(tag);
		setUpdateDialogOpen(true);
	};

	const openDeleteDialog = (tag: Tag) => {
		setSelectedTag(tag);
		setDeleteDialogOpen(true);
	};

	return (
		<>
			<SidebarSection
				icon={<TagIcon />}
				title="Tags"
				action={
					<button
						type="button"
						title="Add Tag"
						className="rounded p-0.5 normal-case text-muted-foreground/60 transition-colors hover:bg-accent hover:text-foreground"
						onClick={() => openCreateDialog()}
					>
						<Plus />
						<span className="sr-only">Add Tag</span>
					</button>
				}
			>
				{error ? (
					<SidebarEmpty>Your tags seem empty.</SidebarEmpty>
				) : isLoading ? (
					<SidebarSkeletonRows />
				) : tags.length ? (
					<ShowMoreList
						items={flatten(tags)}
						render={tag => (
							<TagRow
								key={tag.id}
								tag={tag}
								onEdit={() => openUpdateDialog(tag)}
								onAddNested={() => openCreateDialog(tag.id)}
								onDelete={() => openDeleteDialog(tag)}
							/>
						)}
					/>
				) : (
					<SidebarEmpty>No tags yet.</SidebarEmpty>
				)}
			</SidebarSection>
			<CreateTagDialog
				isOpen={isCreateDialogOpen}
				onClose={() => setCreateDialogOpen(false)}
				onCreate={createTag}
				tags={tags}
				initialParentId={initialParentId}
			/>
			<UpdateTagDialog
				isOpen={isUpdateDialogOpen}
				onClose={() => setUpdateDialogOpen(false)}
				onUpdate={updateTag}
				tags={tags}
				tag={selectedTag}
			/>
			<DeleteTagDialog
				isOpen={isDeleteDialogOpen}
				onClose={() => setDeleteDialogOpen(false)}
				onDelete={deleteTag}
				tag={selectedTag}
			/>
		</>
	);
}

/** One tag: colour, name and file count; its actions are in the "…" menu on the right (one level, no submenus). */
function TagRow({
	tag,
	onEdit,
	onAddNested,
	onDelete,
}: {
	tag: Tag;
	onEdit: () => void;
	onAddNested: () => void;
	onDelete: () => void;
}) {
	return (
		<div className={sidebarRowClass(false, "pr-1")} title={`${tag.name} (${tag._count})`}>
			<span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: tag.color }} />
			<span className="min-w-0 flex-1 truncate">{tag.name}</span>
			<span className="hidden text-[11px] tabular-nums text-muted-foreground/50 md:inline md:group-hover:hidden">{tag._count}</span>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<button
						type="button"
						aria-label={`Actions for ${tag.name}`}
						className="flex rounded p-1 text-muted-foreground/60 transition-colors hover:bg-accent hover:text-foreground md:hidden md:focus-visible:flex md:group-hover:flex md:data-[state=open]:flex"
					>
						<MoreHorizontal className="size-3.5" />
					</button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end" className={cn(MENU_CONTENT, "w-48")}>
					<DropdownMenuItem className={MENU_ITEM} onClick={onEdit}>
						<Pencil /> Edit Tag
					</DropdownMenuItem>
					<DropdownMenuItem className={MENU_ITEM} onClick={onAddNested}>
						<Plus /> Add nested Tag
					</DropdownMenuItem>
					<DropdownMenuSeparator className={MENU_SEPARATOR} />
					<DropdownMenuItem className={cn(MENU_ITEM, MENU_ITEM_DANGER)} onClick={onDelete}>
						<Trash2 /> Delete Tag
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	);
}
