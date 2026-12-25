import { AlertCircle, Check, Edit, Loader2, MoreVertical, Plus, RefreshCw, Settings2, Trash2, X } from "lucide-react";
import { EditStorageDialog } from "./edit-storage-dialog";
import { nicknameSchema, type DriveProvider } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import type { LimitedAccessAccount } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { useEffect, useRef, useState } from "react";
import { FilesLink } from "@/app/v2/(version-2)/(home)/files/_lib/files-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { providerLabel } from "@/app/v2/(version-2)/(home)/files/_lib/providers";
import { cn } from "@/lib/utils";
import { providerToIcon } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/header/source-selector";
import { GOOGLE_CLIENT_INVALID_TEXT, useConnectGoogle } from "@/app/v2/(version-2)/(home)/files/_hooks/useGoogleDrive";
import { BotApiOnlyBadge } from "./telegram-app-fields";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DialogDescription } from "@/components/ui/dialog";
import {
	FilesDialog,
	FilesDialogBody,
	FilesDialogContent,
	FilesDialogFooter,
	FilesDialogHeader,
} from "@/app/v2/(version-2)/(home)/files/_components/dialogs/files-dialog";
import {
	MENU_CONTENT,
	MENU_ITEM,
	MENU_ITEM_DANGER,
	MENU_SEPARATOR,
} from "@/app/v2/(version-2)/(home)/files/_components/dashboard/file-browser/menu-styles";

interface OrgStorageSectionProps {
	accounts: LimitedAccessAccount[] | null;
	/** Owners and admins only: add, rename, remove and change the default. Everyone else sees a read-only list. */
	canManage: boolean;
	/** Row id of the account being made the default, while the request runs. */
	isSettingDefault: string | null;
	onDisconnect: (provider: DriveProvider, accountId: string, tableAccountId: string) => void;
	onSetDefault: (tableAccountId: string) => void;
	onUpdateAccount: (
		providerId: DriveProvider,
		accountId: string,
		tableAccountId: string,
		nickname: string
	) => Promise<void>;
}

interface EditingState {
	id: string;
	nickname: string;
}

interface NicknameInputProps {
	value: string;
	onChange: (value: string) => void;
	onSave: () => void;
	onCancel: () => void;
	error?: string | null;
	maxLength?: number;
	autoFocus?: boolean;
	isSuccess?: boolean;
}

const NicknameInput = ({
	value,
	onChange,
	onSave,
	onCancel,
	error,
	maxLength = 50,
	autoFocus = true,
	isSuccess = false,
}: NicknameInputProps) => {
	const inputRef = useRef<HTMLInputElement>(null);
	const remainingChars = maxLength - value.length;

	useEffect(() => {
		if (autoFocus && inputRef.current) {
			inputRef.current.focus();
			inputRef.current.select();
		}
	}, [autoFocus]);

	const handleKeyDown = (e: React.KeyboardEvent) => {
		if (e.key === "Enter") {
			e.preventDefault();
			onSave();
		} else if (e.key === "Escape") {
			e.preventDefault();
			onCancel();
		}
	};

	return (
		<div className="w-full">
			<div className="relative">
				<Input
					ref={inputRef}
					value={value}
					onChange={e => onChange(e.target.value)}
					onKeyDown={handleKeyDown}
					placeholder="Enter nickname"
					className={cn(
						"h-8 w-full pr-8 ring-0 focus-visible:ring-0 focus-visible:ring-offset-0",
						error && "border-destructive",
						isSuccess && "border-green-500"
					)}
					aria-invalid={!!error}
					aria-describedby={error ? "nickname-error" : undefined}
					maxLength={maxLength}
				/>
				{/* Success checkmark or cancel X */}
				<div className="absolute top-1/2 right-2 -translate-y-1/2">
					{isSuccess ? (
						<Check className="h-4 w-4 text-green-500" />
					) : (
						<div className="flex items-center gap-1">
							<span className="text-muted-foreground text-xs">{remainingChars}</span>
							<Button
								variant="ghost"
								size="icon"
								className="h-6 w-6 p-0 hover:bg-transparent"
								onClick={onCancel}
								aria-label="Cancel editing"
							>
								<X className="text-muted-foreground hover:text-destructive h-4 w-4" />
							</Button>
						</div>
					)}
				</div>
			</div>
			{/* Error message with proper spacing */}
			{error && (
				<p className="text-destructive mt-1.5 flex items-center gap-1 text-xs" id="nickname-error" role="alert">
					<AlertCircle className="h-3 w-3" />
					{error}
				</p>
			)}
		</div>
	);
};

export function OrgStorageSection({
	accounts,
	canManage,
	isSettingDefault,
	onDisconnect,
	onSetDefault,
	onUpdateAccount,
}: OrgStorageSectionProps) {
	const [editing, setEditing] = useState<EditingState | null>(null);
	const [validationError, setValidationError] = useState<string | null>(null);
	const [isSaving, setIsSaving] = useState(false);
	const [successStates, setSuccessStates] = useState<Set<string>>(new Set());
	const [removing, setRemoving] = useState<LimitedAccessAccount | null>(null);
	const [editingAccount, setEditingAccount] = useState<LimitedAccessAccount | null>(null);

	const handleEdit = (account: LimitedAccessAccount) => {
		setEditing({ id: account.id, nickname: account.nickname || "" });
		setValidationError(null);
		// Clear any existing success state for this account
		setSuccessStates(prev => {
			const newSet = new Set(prev);
			newSet.delete(account.id);
			return newSet;
		});
	};

	const handleSave = async (provider: DriveProvider, accountId: string, tableAccountId: string) => {
		if (!editing) return;

		// Validate input
		const parseResult = nicknameSchema.safeParse(editing.nickname);
		if (!parseResult.success) {
			const issue = parseResult.error.issues[0];
			setValidationError(issue?.message || "Nickname is required");
			return;
		}

		try {
			setIsSaving(true);
			await onUpdateAccount(provider, accountId, tableAccountId, editing.nickname.trim());

			// Show success state
			setSuccessStates(prev => new Set(prev).add(tableAccountId));
			setValidationError(null);

			// Clear success state and editing after a delay
			setTimeout(() => {
				setSuccessStates(prev => {
					const newSet = new Set(prev);
					newSet.delete(tableAccountId);
					return newSet;
				});
				setEditing(null);
			}, 1500);
		} catch (error) {
			console.error("Failed to update account nickname:", error);
			setValidationError("Failed to save changes. Please try again.");
		} finally {
			setIsSaving(false);
		}
	};

	const handleCancel = () => {
		setEditing(null);
		setValidationError(null);
		// Clear any success states
		if (editing) {
			setSuccessStates(prev => {
				const newSet = new Set(prev);
				newSet.delete(editing.id);
				return newSet;
			});
		}
	};

	const handleNicknameChange = (value: string) => {
		if (editing) {
			setEditing({ ...editing, nickname: value });
			// Clear validation error when user starts typing again
			if (validationError) {
				try {
					nicknameSchema.parse(value);
					setValidationError(null);
				} catch {
					// Keep the existing error if validation still fails
				}
			}
		}
	};

	return (
		<section id="accounts" className="rounded-2xl border border-border/60 bg-card/60">
			<div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/40 px-5 py-4">
				<div className="min-w-0">
					<h2 className="text-base font-semibold">Organization storage</h2>
					<p className="text-sm text-muted-foreground">
						{canManage
							? "Where your organization stores its files: S3-compatible buckets, Telegram chats and Google Drives"
							: "Where your organization stores files. Only an owner or admin can change this."}
					</p>
				</div>
				{canManage && (
					<Button asChild size="sm" className="h-8 shrink-0 gap-1.5 rounded-lg px-3 text-xs">
						<FilesLink to="/configure/storage/new">
							<Plus className="h-4 w-4" />
							Add storage
						</FilesLink>
					</Button>
				)}
			</div>
			<ul className="divide-y divide-border/40">
				{accounts?.map(account => (
					<li key={`${account.providerId}-${account.accountId}`} className="group flex items-center gap-3 px-5 py-3">
						<span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background">
							{providerToIcon(account.providerId)}
						</span>
						<div className="min-w-0 flex-1">
							{editing?.id === account.id ? (
								<NicknameInput
									value={editing.nickname}
									onChange={handleNicknameChange}
									onSave={() => handleSave(account.providerId as DriveProvider, account.accountId, account.id)}
									onCancel={handleCancel}
									error={validationError}
									maxLength={50}
									isSuccess={successStates.has(account.id)}
								/>
							) : (
								<div className="flex min-w-0 flex-wrap items-center gap-1.5">
									<span className="truncate text-sm font-medium">{account.nickname || providerLabel(account.providerId)}</span>
									{account.isDefault && (
										<Badge variant="default" className="h-5 gap-1 px-1.5 text-[10px]">
											<Check className="h-3 w-3" /> Default
										</Badge>
									)}
									{account.needsReconnect && (
										<Badge variant="outline" className="h-5 border-amber-500/40 px-1.5 text-[10px] text-amber-600 dark:text-amber-400">
											{account.reconnectCode === "google_client_invalid" ? "Google client invalid" : "Reconnect needed"}
										</Badge>
									)}
									{account.providerId === "telegram" && account.hints?.mtproto === false && <BotApiOnlyBadge />}
								</div>
							)}
							<p className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
								<span>{providerLabel(account.providerId)}</span>
								{account.providerId === "telegram" && account.hints?.chatTitle && (
									<>
										<span aria-hidden>·</span>
										<span className="truncate">{account.hints.chatTitle}</span>
									</>
								)}
								{account.providerId === "telegram" && account.hints?.chatType && (
									<Badge variant="secondary" className="h-4 px-1 text-[10px] font-normal">
										{account.hints.chatType === "channel" ? "Channel" : "Group"}
									</Badge>
								)}
								{account.providerId === "s3" && account.hints?.bucketName && (
									<>
										<span aria-hidden>·</span>
										<span className="truncate">{account.hints.bucketName}</span>
									</>
								)}
								{account.providerId === "google" && account.hints?.email && (
									<>
										<span aria-hidden>·</span>
										<span className="truncate">{account.hints.email}</span>
									</>
								)}
								<span aria-hidden>·</span>
								<span>Added {account.createdAt ? new Date(account.createdAt).toLocaleDateString() : "N/A"}</span>
							</p>
							{account.needsReconnect && account.reconnectCode === "google_client_invalid" && (
								<p className="mt-0.5 text-xs text-amber-600 dark:text-amber-400">{GOOGLE_CLIENT_INVALID_TEXT}.</p>
							)}
						</div>
						{canManage && account.needsReconnect && account.providerId === "google" && (
							<ReconnectButton accountRowId={account.id} label={account.nickname || "Google Drive"} />
						)}
						{canManage && editing?.id !== account.id && (
							<StorageRowMenu
								account={account}
								settingDefault={isSettingDefault === account.id}
								onRename={() => handleEdit(account)}
								onEdit={() => setEditingAccount(account)}
								onSetDefault={() => onSetDefault(account.id)}
								onRemove={() => setRemoving(account)}
							/>
						)}
					</li>
				))}
			</ul>
			<EditStorageDialog account={editingAccount} onClose={() => setEditingAccount(null)} />
			<RemoveStorageDialog
				account={removing}
				onClose={() => setRemoving(null)}
				onConfirm={account => {
					setRemoving(null);
					onDisconnect(account.providerId as DriveProvider, account.accountId, account.id);
				}}
			/>
		</section>
	);
}

/** Make default, Rename and Remove for one storage, in one ⋮ menu (one level, no submenus). */
function StorageRowMenu({
	account,
	settingDefault,
	onRename,
	onEdit,
	onSetDefault,
	onRemove,
}: {
	account: LimitedAccessAccount;
	settingDefault: boolean;
	onRename: () => void;
	onEdit: () => void;
	onSetDefault: () => void;
	onRemove: () => void;
}) {
	const name = account.nickname || providerLabel(account.providerId);
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button
					variant="ghost"
					size="icon"
					className="size-8 shrink-0 rounded-lg text-muted-foreground hover:text-foreground data-[state=open]:bg-accent"
					disabled={settingDefault}
				>
					{settingDefault ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreVertical className="h-4 w-4" />}
					<span className="sr-only">Actions for {name}</span>
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className={cn(MENU_CONTENT, "w-48")}>
				{!account.isDefault && (
					<DropdownMenuItem className={cn(MENU_ITEM, "cursor-pointer")} onClick={onSetDefault}>
						<Check /> Make default
					</DropdownMenuItem>
				)}
				<DropdownMenuItem className={cn(MENU_ITEM, "cursor-pointer")} onClick={onRename}>
					<Edit /> Rename
				</DropdownMenuItem>
				<DropdownMenuItem className={cn(MENU_ITEM, "cursor-pointer")} onClick={onEdit}>
					<Settings2 /> Edit storage
				</DropdownMenuItem>
				<DropdownMenuSeparator className={MENU_SEPARATOR} />
				<DropdownMenuItem
					className={cn(MENU_ITEM, MENU_ITEM_DANGER, "cursor-pointer")}
					disabled={account.isDefault}
					onClick={onRemove}
				>
					<Trash2 /> Remove
				</DropdownMenuItem>
				{account.isDefault && (
					<p className="px-2.5 pb-1 pt-0.5 text-[11px] text-muted-foreground">Make another storage the default to remove this one.</p>
				)}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

/** Asks before removing a storage account; the same remove call as before runs on confirm. */
function RemoveStorageDialog({
	account,
	onClose,
	onConfirm,
}: {
	account: LimitedAccessAccount | null;
	onClose: () => void;
	onConfirm: (account: LimitedAccessAccount) => void;
}) {
	const name = account ? account.nickname || providerLabel(account.providerId) : "";
	return (
		<FilesDialog open={!!account} onOpenChange={open => !open && onClose()}>
			<FilesDialogContent size="md">
				<FilesDialogHeader icon={<Trash2 className="text-destructive" />} title={`Remove “${name}”?`} />
				<FilesDialogBody>
					<DialogDescription className="text-sm">
						Everyone in the organization stops seeing this storage in Files.
					</DialogDescription>
				</FilesDialogBody>
				<FilesDialogFooter>
					<Button variant="outline" onClick={onClose}>
						Cancel
					</Button>
					<Button variant="destructive" onClick={() => account && onConfirm(account)}>
						Remove
					</Button>
				</FilesDialogFooter>
			</FilesDialogContent>
		</FilesDialog>
	);
}

/** Google Drive whose grant was revoked: connect it again (Google comes back to the storage page). */
function ReconnectButton({ accountRowId, label }: { accountRowId: string; label: string }) {
	const connect = useConnectGoogle();
	return (
		<Button
			variant="outline"
			size="sm"
			disabled={connect.isPending}
			onClick={() => connect.mutate({ returnPath: "/configure/storage", accountId: accountRowId })}
		>
			{connect.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
			Reconnect
			<span className="sr-only">{label}</span>
		</Button>
	);
}
