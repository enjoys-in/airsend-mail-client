import {
	FilesDialog,
	FilesDialogBody,
	FilesDialogContent,
	FilesDialogFooter,
	FilesDialogHeader,
} from "./files-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useEffect, useState, type ReactNode } from "react";
import { FieldError } from "@/app/v2/(version-2)/(home)/files/_components/common/field-error";
import { createTagSchema } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import type { Tag } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { Tag as TagIcon } from "lucide-react";

function renderTagSelectItems(tags: Tag[], level = 0): ReactNode[] {
	return tags.flatMap(tag => [
		<SelectItem key={tag.id} value={tag.id}>
			<span className="flex items-center">
				{level > 0 && <span className="text-muted-foreground mr-2">{"│\u00A0".repeat(level - 1)}└─</span>}
				{tag.name}
			</span>
		</SelectItem>,
		...(tag.children ? renderTagSelectItems(tag.children, level + 1) : []),
	]);
}

interface CreateTagDialogProps {
	isOpen: boolean;
	onClose: () => void;
	onCreate: (data: { name: string; color: string; parentId?: string }) => void;
	tags: Tag[];
	initialParentId?: string;
}

export function CreateTagDialog({ isOpen, onClose, onCreate, tags, initialParentId }: CreateTagDialogProps) {
	const [name, setName] = useState("");
	const [color, setColor] = useState("#808080");
	const [parentId, setParentId] = useState<string | undefined>(undefined);
	const [errors, setErrors] = useState<{ name?: string; color?: string }>({});

	useEffect(() => {
		if (isOpen) {
			setParentId(initialParentId);
		} else {
			// Batch state updates to avoid race conditions
			const resetName = "";
			const resetColor = "#808080";
			const resetParentId = undefined;
			const resetErrors = {};

			setName(resetName);
			setColor(resetColor);
			setParentId(resetParentId);
			setErrors(resetErrors);
		}
	}, [isOpen, initialParentId]);

	// Real-time validation
	useEffect(() => {
		const validationResult = createTagSchema.safeParse({
			name,
			color,
			parentId: parentId === "none" ? undefined : parentId,
		});
		if (!validationResult.success) {
			const newErrors: { name?: string; color?: string } = {};
			validationResult.error.issues.forEach(issue => {
				if (issue.path.includes("name")) {
					newErrors.name = issue.message;
				}
				if (issue.path.includes("color")) {
					newErrors.color = issue.message;
				}
			});
			setErrors(newErrors);
		} else {
			setErrors({});
		}
	}, [name, color, parentId]);

	const handleSubmit = () => {
		const validationResult = createTagSchema.safeParse({
			name,
			color,
			parentId: parentId === "none" ? undefined : parentId,
		});
		if (validationResult.success) {
			onCreate({
				name: validationResult.data.name,
				color: validationResult.data.color,
				parentId: validationResult.data.parentId ?? undefined,
			});
			onClose();
		} else {
			// Update errors for final validation
			const newErrors: { name?: string; color?: string } = {};
			validationResult.error.issues.forEach(issue => {
				if (issue.path.includes("name")) {
					newErrors.name = issue.message;
				}
				if (issue.path.includes("color")) {
					newErrors.color = issue.message;
				}
			});
			setErrors(newErrors);
		}
	};

	const isValid = Object.keys(errors).length === 0 && name.trim().length > 0;

	return (
		<FilesDialog open={isOpen} onOpenChange={onClose}>
			<FilesDialogContent size="md">
				<FilesDialogHeader icon={<TagIcon />} title="Create New Tag" description="Create a new tag to organize your files." />
				<FilesDialogBody className="grid gap-4">
					<div className="grid grid-cols-4 items-center gap-4">
						<Label htmlFor="new-tag-name" className="text-right">
							Name
						</Label>
						<div className="col-span-3">
							<Input
								id="new-tag-name"
								value={name}
								onChange={e => setName(e.target.value)}
								className={errors.name ? "border-destructive" : ""}
								placeholder="Enter tag name (letters and spaces only)"
							/>
						</div>
					</div>
					<div className="-mt-2 text-xs text-destructive empty:hidden">{errors.name && <FieldError error={errors.name} />}</div>
					<div className="grid grid-cols-4 items-center gap-4">
						<Label htmlFor="new-tag-color" className="text-right">
							Color
						</Label>
						<div className="col-span-3">
							<Input id="new-tag-color" type="color" value={color} onChange={e => setColor(e.target.value)} className="h-10 w-16 cursor-pointer p-1" />
						</div>
					</div>
					<div className="-mt-2 text-xs text-destructive empty:hidden">{errors.color && <FieldError error={errors.color} />}</div>
					<div className="grid grid-cols-4 items-center gap-4">
						<Label htmlFor="new-tag-parent" className="text-right">
							Parent Tag
						</Label>
						<Select
							value={parentId || "none"}
							onValueChange={value => setParentId(value === "none" ? undefined : value)}
						>
							<SelectTrigger className="col-span-3" id="new-tag-parent">
								<SelectValue placeholder="Select a parent tag" />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="none">None</SelectItem>
								{renderTagSelectItems(tags)}
							</SelectContent>
						</Select>
					</div>
				</FilesDialogBody>
				<FilesDialogFooter>
					<Button variant="outline" onClick={onClose}>
						Cancel
					</Button>
					<Button onClick={handleSubmit} disabled={!isValid}>
						Create
					</Button>
				</FilesDialogFooter>
			</FilesDialogContent>
		</FilesDialog>
	);
}
