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
import { AnimatePresence, motion, type Variants } from "framer-motion";
import { ChevronDown, Pencil, Plus, Tag as TagIcon, Trash2 } from "lucide-react";
import { useTags } from "@/app/v2/(version-2)/(home)/files/_hooks/useTags";
import type { Tag } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { SidebarEmpty, SidebarSection, SidebarSkeletonRows, sidebarRowClass } from "./sidebar-ui";
import { MENU_CONTENT, MENU_ITEM, MENU_ITEM_DANGER, MENU_SEPARATOR } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/file-browser/menu-styles";

const containerVariants: Variants = {
	open: {
		opacity: 1,
		height: "auto",
		transition: {
			duration: 0.3,
			ease: "easeOut",
			staggerChildren: 0.1,
			delayChildren: 0.1,
		},
	},
	closed: {
		opacity: 0,
		height: 0,
		transition: {
			duration: 0.3,
			ease: "easeIn",
			staggerChildren: 0.05,
			staggerDirection: -1,
		},
	},
};

// TODO: add keyboard shortcuts
export default function TagMenu() {
	const { tags, isLoading, error, createTag, updateTag, deleteTag } = useTags();
	const [isOpen, setIsOpen] = useState(true);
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
				open={isOpen}
				onToggle={() => setIsOpen(!isOpen)}
				action={
					<button
						type="button"
						title="Add Tag"
						className="rounded p-1 text-muted-foreground/60 transition-colors hover:bg-accent hover:text-foreground"
						onClick={() => openCreateDialog()}
					>
						<Plus className="size-3.5" />
						<span className="sr-only">Add Tag</span>
					</button>
				}
			>
				{error ? (
					<SidebarEmpty>Your tags seem empty.</SidebarEmpty>
				) : isLoading ? (
					<SidebarSkeletonRows />
				) : tags.length ? (
					<TagTree
						tags={tags}
						openUpdateDialog={openUpdateDialog}
						openDeleteDialog={openDeleteDialog}
						openCreateDialog={openCreateDialog}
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

interface TagTreeProps {
	tags: Tag[];
	openUpdateDialog: (tag: Tag) => void;
	openDeleteDialog: (tag: Tag) => void;
	openCreateDialog: (parentId?: string) => void;
}

function TagTree({ tags, openUpdateDialog, openDeleteDialog, openCreateDialog }: TagTreeProps) {
	const [openTags, setOpenTags] = useState<Record<string, boolean>>({});

	const toggleTag = (tagId: string) => {
		setOpenTags(prev => ({
			...prev,
			[tagId]: !prev[tagId],
		}));
	};

	return (
		<>
			{tags.map(tag => (
				<div key={tag.id}>
					<div className={sidebarRowClass(false, "pr-1")}>
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<button
									type="button"
									title={`${tag.name} (${tag._count})`}
									className="flex min-w-0 flex-1 items-center gap-2 text-left outline-none"
								>
									<span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: tag.color }} />
									<span className="truncate">{tag.name}</span>
									<span className="ml-auto pr-1 text-[11px] tabular-nums text-muted-foreground/50">{tag._count}</span>
								</button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="end" className={cn(MENU_CONTENT, "w-48")}>
								<DropdownMenuItem className={MENU_ITEM} onClick={() => openUpdateDialog(tag)}>
									<Pencil /> Edit Tag
								</DropdownMenuItem>
								<DropdownMenuItem className={MENU_ITEM} onClick={() => openCreateDialog(tag.id)}>
									<Plus /> Add nested Tag
								</DropdownMenuItem>
								<DropdownMenuSeparator className={MENU_SEPARATOR} />
								<DropdownMenuItem
									className={cn(MENU_ITEM, MENU_ITEM_DANGER)}
									onClick={() => openDeleteDialog(tag)}
								>
									<Trash2 /> Delete Tag
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>

						{tag.children && tag.children.length > 0 && (
							<button
								type="button"
								onClick={e => {
									e.stopPropagation();
									toggleTag(tag.id);
								}}
								aria-label={openTags[tag.id] ? "Collapse" : "Expand"}
								className="rounded p-1 text-muted-foreground/60 transition-colors hover:bg-accent hover:text-foreground"
							>
								<ChevronDown
									className={`size-3.5 transition-transform duration-300 ${openTags[tag.id] ? "rotate-180" : ""}`}
								/>
							</button>
						)}
					</div>

					{tag.children && tag.children.length > 0 && (
						<AnimatePresence>
							{openTags[tag.id] && (
								<motion.div
									key={`tag-children-${tag.id}`}
									initial="closed"
									animate="open"
									exit="closed"
									variants={containerVariants}
									style={{ overflow: "hidden" }}
									className="ml-3.5 flex flex-col gap-0.5 border-l border-border/60 pl-1.5"
								>
									<TagTree
										tags={tag.children}
										openUpdateDialog={openUpdateDialog}
										openDeleteDialog={openDeleteDialog}
										openCreateDialog={openCreateDialog}
									/>
								</motion.div>
							)}
						</AnimatePresence>
					)}
				</div>
			))}
		</>
	);
}
