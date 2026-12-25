import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useFilesNavigate } from "@/app/v2/(version-2)/(home)/files/_lib/files-nav";
import { FileArchive, FolderPlus, FolderUp, Plus, Upload, type LucideIcon } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { UploadFolderDialog } from "@/app/v2/(version-2)/(home)/files/_components/dialogs/upload-folder-dialog";
import { CreateFolderDialog } from "@/app/v2/(version-2)/(home)/files/_components/dialogs/create-folder-dialog";
import { UploadFileDialog } from "@/app/v2/(version-2)/(home)/files/_components/dialogs/upload-files-dialog";
import { ExtractZipDialog } from "@/app/v2/(version-2)/(home)/files/_components/dialogs/extract-zip-dialog";
import { useAccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import { providerToSlug, type DriveProvider } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { MENU_CONTENT, MENU_ITEM } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/file-browser/menu-styles";

// "New" in Files: upload files, upload a folder, create a folder, upload a ZIP and extract it. One provider per open folder owns the dialogs; the
// header's New button, the sidebar's New button, the empty folder and the right-click menu on empty space all open them.
// The uploads go through the app's upload queue (useUploadFile); the service decides who may upload.

export type NewAction = "upload-files" | "upload-folder" | "create-folder" | "extract-zip";

interface NewActions {
	folderId: string;
	open: (action: NewAction) => void;
}

const NewActionsContext = createContext<NewActions | null>(null);

/** Chosen on a page without a folder open (Settings, Shared with me): run once My files has opened. */
let pendingAction: NewAction | null = null;

export function NewActionsProvider({ folderId, children }: { folderId: string; children: ReactNode }) {
	const [dialog, setDialog] = useState<NewAction | null>(() => pendingAction);
	useEffect(() => {
		pendingAction = null;
	}, []);
	const open = useCallback((action: NewAction) => setDialog(action), []);
	const value = useMemo(() => ({ folderId, open }), [folderId, open]);
	const onOpenChange = (action: NewAction) => (isOpen: boolean) => setDialog(isOpen ? action : null);

	return (
		<NewActionsContext.Provider value={value}>
			{children}
			<UploadFileDialog open={dialog === "upload-files"} onOpenChange={onOpenChange("upload-files")} parentId={folderId} />
			<UploadFolderDialog open={dialog === "upload-folder"} onOpenChange={onOpenChange("upload-folder")} parentId={folderId} />
			<CreateFolderDialog open={dialog === "create-folder"} onOpenChange={onOpenChange("create-folder")} parentId={folderId} />
			<ExtractZipDialog open={dialog === "extract-zip"} onOpenChange={onOpenChange("extract-zip")} parentId={folderId} />
		</NewActionsContext.Provider>
	);
}

/** The open folder's New actions; null outside a folder view. */
export function useNewActions() {
	return useContext(NewActionsContext);
}

export interface NewEntry {
	action: NewAction;
	label: string;
	icon: LucideIcon;
}

export const NEW_ENTRIES: NewEntry[] = [
	{ action: "upload-files", label: "Upload files", icon: Upload },
	{ action: "upload-folder", label: "Upload folder", icon: FolderUp },
	{ action: "create-folder", label: "New folder", icon: FolderPlus },
	{ action: "extract-zip", label: "Upload ZIP and extract", icon: FileArchive },
];

/**
 * Runs a New action: in the open folder, or (Settings, Shared with me) in the storage's My files, which opens first.
 */
function useRunNew() {
	const ctx = useNewActions();
	const navigate = useFilesNavigate();
	const { providerId, accountId } = useAccountProvider();
	return (action: NewAction) => {
		if (ctx) return ctx.open(action);
		pendingAction = action;
		const providerSlug = providerId ? providerToSlug(providerId as DriveProvider) : undefined;
		if (providerSlug && accountId) {
			void navigate({ to: "/dashboard/$providerSlug/$accountId", params: { providerSlug, accountId }, search: {} });
		} else {
			void navigate({ to: "/dashboard" });
		}
	};
}

function NewMenu({ trigger, align = "end" }: { trigger: ReactNode; align?: "start" | "end" }) {
	const run = useRunNew();
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
			<DropdownMenuContent align={align} className={cn(MENU_CONTENT, "w-52")}>
				{NEW_ENTRIES.map(entry => (
					<DropdownMenuItem key={entry.action} onClick={() => run(entry.action)} className={cn(MENU_ITEM, "cursor-pointer")}>
						<entry.icon />
						{entry.label}
					</DropdownMenuItem>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

/** The header's New button: "+ New", only "+" on phones. */
export function NewHeaderButton({ name = "New" }: { name?: string }) {
	return (
		<NewMenu
			trigger={
				<Button size="sm" aria-label={name} className="h-8 shrink-0 gap-1.5 rounded-lg px-2 text-xs font-medium sm:px-3">
					<Plus className="h-4 w-4" />
					<span className="hidden sm:inline">{name}</span>
				</Button>
			}
		/>
	);
}

/** The sidebar's New button, on top like mail's Compose. */
export function NewSidebarButton() {
	return (
		<NewMenu
			align="start"
			trigger={
				<Button className="flex h-9 w-full items-center justify-center gap-2 rounded-lg text-sm font-medium shadow-sm">
					<Plus className="h-4 w-4" />
					<span>New</span>
				</Button>
			}
		/>
	);
}
