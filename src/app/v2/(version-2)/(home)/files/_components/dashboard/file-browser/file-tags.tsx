import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { CreateTagDialog } from "../../dialogs/create-tag-dialog";
import { cn } from "@/lib/utils";
import { MENU_CONTENT, MENU_ITEM } from "./menu-styles";
import type { File, Tag } from "../../../_packages/shared";
import { useTags } from "../../../_hooks/useTags";
import { Plus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

interface FileTagsProps {
	file: File;
	availableTags: Tag[];
	refetch: () => void;
}

export function FileTags({ file, availableTags, refetch }: FileTagsProps) {
	const { addTagsToFile, removeTagsFromFile, createTag } = useTags(file.parentId);
	const [isCreateTagOpen, setIsCreateTagOpen] = useState(false);

	const handleAddTag = (tagId: string) => {
		addTagsToFile({ fileId: file.id, tagIds: [tagId], onSuccess: refetch });
	};

	const handleRemoveTag = (tagId: string) => {
		removeTagsFromFile({ fileId: file.id, tagIds: [tagId], onSuccess: refetch });
	};

	const handleCreateTag = async (data: { name: string; color: string; parentId?: string }) => {
		// Create the tag
		createTag(data, {
			onSuccess: newTag => {
				setIsCreateTagOpen(false);
				// Add the new tag to the file
				handleAddTag(newTag.id);
				refetch();
			},
			onError: error => {
				console.error("Failed to create tag:", error);
				toast.message("Failed to create tag. Please try again.");
			},
		});
	};

	const fileTagIds = file.tags?.map(t => t.id) ?? [];

	// Helper function to flatten hierarchical tag structure
	const flattenTags = (tags: Tag[]): Tag[] => {
		const flattened: Tag[] = [];
		const flattenRecursive = (tagList: Tag[]) => {
			tagList.forEach(tag => {
				flattened.push(tag);
				if (tag.children && tag.children.length > 0) {
					flattenRecursive(tag.children);
				}
			});
		};
		flattenRecursive(tags);
		return flattened;
	};

	// Get up to date tag information (in case tag is updated or deleted)
	const getUpdatedFileTags = () => {
		if (!file.tags) return [];

		// Create a flat lookup map of all available tags for O(1) access
		const tagMap = new Map<string, Tag>();
		const buildTagMap = (tags: Tag[]) => {
			tags.forEach(tag => {
				tagMap.set(tag.id, tag);
				if (tag.children) {
					buildTagMap(tag.children);
				}
			});
		};
		buildTagMap(availableTags);
		return file.tags
			.map(fileTag => tagMap.get(fileTag.id) || fileTag) // Use updated tag if available, fallback to original
			.filter(tag => tagMap.has(tag.id)); // Only keep tags that still exist
	};

	const updatedFileTags = getUpdatedFileTags();
	const flattenedAvailableTags = flattenTags(availableTags).filter(tag => !fileTagIds.includes(tag.id));

	return (
		<div className="flex max-w-[9.5rem] items-center gap-1.5 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
			{updatedFileTags.map(tag => (
				<span
					key={tag.id}
					className="group/tag relative inline-flex h-5 shrink-0 cursor-default items-center gap-1 rounded-md px-1.5 text-[11px] font-medium text-muted-foreground transition-all duration-200 hover:pr-5"
					style={{ backgroundColor: `${tag.color}20` }}
				>
					<span className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: tag.color }} />
					<span className="max-w-[6rem] truncate">{tag.name}</span>
					<button
						type="button"
						aria-label={`Remove ${tag.name}`}
						// Always shown on touch screens (no hover)
						className="absolute right-1 top-1/2 flex size-3.5 -translate-y-1/2 items-center justify-center rounded opacity-70 transition-opacity duration-200 hover:bg-background/60 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/tag:opacity-70 hover:!opacity-100"
						onClick={() => handleRemoveTag(tag.id)}
					>
						<X className="size-3" />
					</button>
				</span>
			))}
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<button
						type="button"
						title="Add a tag"
						className="flex size-5 shrink-0 items-center justify-center rounded-full text-muted-foreground/60 transition-colors hover:bg-accent hover:text-foreground data-[state=open]:bg-accent"
					>
						<Plus className="size-3.5" />
						<span className="sr-only">Add a tag</span>
					</button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="start" className={cn(MENU_CONTENT, "w-48")}>
					{flattenedAvailableTags.length > 0 ? (
						flattenedAvailableTags.map(tag => (
							<DropdownMenuItem key={tag.id} onClick={() => handleAddTag(tag.id)} className={cn(MENU_ITEM, "cursor-pointer")}>
								<span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: tag.color }} />
								<span className="truncate">{tag.name}</span>
							</DropdownMenuItem>
						))
					) : (
						<DropdownMenuItem onClick={() => setIsCreateTagOpen(true)} className={cn(MENU_ITEM, "cursor-pointer")}>
							<Plus /> Create new tag
						</DropdownMenuItem>
					)}
				</DropdownMenuContent>
			</DropdownMenu>
			<CreateTagDialog
				isOpen={isCreateTagOpen}
				onClose={() => setIsCreateTagOpen(false)}
				onCreate={handleCreateTag}
				tags={availableTags}
			/>
		</div>
	);
}
