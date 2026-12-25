import { useEffect, useState } from "react";
import { AlertTriangle, Info, Loader2, Pencil, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
	FilesDialog,
	FilesDialogBody,
	FilesDialogContent,
	FilesDialogFooter,
	FilesDialogHeader,
} from "@/app/v2/(version-2)/(home)/files/_components/dialogs/files-dialog";
import { FieldError } from "@/app/v2/(version-2)/(home)/files/_components/common/field-error";
import { providerLabel } from "@/app/v2/(version-2)/(home)/files/_lib/providers";
import type { LimitedAccessAccount } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import {
	cachedChats,
	showWarnings,
	StorageApiError,
	useDetectChats,
	useEditStorage,
	type DetectChatsResult,
	type DetectSource,
	type GoogleEdit,
	type S3Edit,
	type TelegramChatType,
	type TelegramEdit,
} from "@/app/v2/(version-2)/(home)/files/_hooks/useStorageEdit";
import { BotCheck, ChatTypeSelector, TelegramChatPicker } from "./telegram-chat-picker";
import { TelegramAppFields } from "./telegram-app-fields";
import { GOOGLE_CLIENT_ID_PATTERN } from "./google-drive-form";
import { GOOGLE_CLIENT_INVALID_TEXT, useConnectGoogle } from "@/app/v2/(version-2)/(home)/files/_hooks/useGoogleDrive";

// Edit a storage account (owners and admins). Fields start from the stored account's masked hints; secrets (bot token,
// Telegram API hash, S3 keys, Google client secret) start empty and an empty secret keeps the stored one. Only the fields that changed are sent. A server error
// about one field shows under it. Nothing typed into a secret field is kept anywhere but this form's state.

type Errors = Partial<Record<string, string>>;

export function EditStorageDialog({ account, onClose }: { account: LimitedAccessAccount | null; onClose: () => void }) {
	return (
		<FilesDialog open={!!account} onOpenChange={open => !open && onClose()}>
			{account && (
				<FilesDialogContent size="lg">
					<FilesDialogHeader
						icon={<Pencil />}
						title={`Edit ${account.nickname || providerLabel(account.providerId)}`}
						description={`${providerLabel(account.providerId)} storage. Leave a secret empty to keep the current one.`}
					/>
					{/* Remounted per account, so nothing typed for one storage carries over to another. */}
					<EditForm key={account.id} account={account} onClose={onClose} />
				</FilesDialogContent>
			)}
		</FilesDialog>
	);
}

function EditForm({ account, onClose }: { account: LimitedAccessAccount; onClose: () => void }) {
	const hints = account.hints ?? {};
	const edit = useEditStorage();
	const detect = useDetectChats();
	const [errors, setErrors] = useState<Errors>({});
	const [formError, setFormError] = useState<string | null>(null);
	const [unreachable, setUnreachable] = useState<string | null>(null);

	const [nickname, setNickname] = useState(account.nickname ?? "");
	// Telegram
	const [botToken, setBotToken] = useState("");
	const [chatId, setChatId] = useState(hints.chatId ?? "");
	const [chatType, setChatType] = useState<TelegramChatType | undefined>(hints.chatType ?? undefined);
	const [chats, setChats] = useState<DetectChatsResult | null>(null);
	const [apiId, setApiId] = useState("");
	const [apiHash, setApiHash] = useState("");
	// Google Drive
	const [clientSecret, setClientSecret] = useState("");
	const [changingClient, setChangingClient] = useState(false);
	const [newClientId, setNewClientId] = useState("");
	const [newClientSecret, setNewClientSecret] = useState("");
	const reconnect = useConnectGoogle({ onFieldError: err => setErrors({ [`new${err.field === "clientId" ? "ClientId" : "ClientSecret"}`]: err.message }) });
	// S3
	const [accessKeyId, setAccessKeyId] = useState("");
	const [secretAccessKey, setSecretAccessKey] = useState("");
	const [region, setRegion] = useState(hints.region ?? "");
	const [endpoint, setEndpoint] = useState(hints.endpoint ?? "");
	const [forcePathStyle, setForcePathStyle] = useState(!!hints.forcePathStyle);

	const isTelegram = account.providerId === "telegram";
	const isS3 = account.providerId === "s3";
	const isGoogle = account.providerId === "google";

	// The chats this account's bot saw recently show at once (files:tg-chats), then the list is asked again.
	useEffect(() => {
		if (!isTelegram) return;
		let live = true;
		void cachedChats(account.id).then(cached => live && cached && setChats(prev => prev ?? cached));
		detect.mutate({ accountId: account.id }, { onSuccess: result => live && setChats(result) });
		return () => {
			live = false;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps -- once per opened account
	}, [account.id, isTelegram]);

	const chatChanged = isTelegram && !!hints.chatId && chatId.trim() !== hints.chatId;

	const showError = (err: unknown) => {
		if (err instanceof StorageApiError && err.code === "old_chat_unreachable") {
			setUnreachable(err.message);
			return;
		}
		if (err instanceof StorageApiError && err.field) {
			setErrors({ [err.field]: err.message });
			return;
		}
		setFormError(err instanceof Error ? err.message : "Couldn't save the storage.");
	};

	const findChats = () => {
		setErrors(e => ({ ...e, botToken: undefined }));
		const source: DetectSource = botToken.trim() ? { botToken: botToken.trim() } : { accountId: account.id };
		detect.mutate(source, { onSuccess: setChats, onError: showError });
	};

	const changes = (): TelegramEdit | S3Edit | GoogleEdit => {
		const name = nickname.trim();
		const out: TelegramEdit & S3Edit & GoogleEdit = {};
		if (name !== (account.nickname ?? "")) out.nickname = name || null;
		if (isTelegram) {
			if (botToken.trim()) out.botToken = botToken.trim();
			if (chatId.trim() && chatId.trim() !== (hints.chatId ?? "")) out.chatId = chatId.trim();
			if (chatType && chatType !== (hints.chatType ?? undefined)) out.chatType = chatType;
			if (apiId.trim()) out.apiId = apiId.trim();
			if (apiHash.trim()) out.apiHash = apiHash.trim();
		}
		if (isGoogle && clientSecret.trim()) out.clientSecret = clientSecret.trim();
		if (isS3) {
			if (accessKeyId.trim()) out.accessKeyId = accessKeyId.trim();
			if (secretAccessKey) out.secretAccessKey = secretAccessKey;
			if (region.trim() && region.trim() !== (hints.region ?? "")) out.region = region.trim();
			// An emptied endpoint removes it.
			if (endpoint.trim() !== (hints.endpoint ?? "")) out.endpoint = endpoint.trim();
			if (forcePathStyle !== !!hints.forcePathStyle) out.forcePathStyle = forcePathStyle;
		}
		return out;
	};

	const save = (acknowledgeUnreadableFiles = false) => {
		setErrors({});
		setFormError(null);
		const body = changes();
		if (acknowledgeUnreadableFiles) (body as TelegramEdit).acknowledgeUnreadableFiles = true;
		if (Object.keys(body).length === 0) return onClose();
		edit.mutate(
			{ id: account.id, changes: body },
			{
				onSuccess: ({ warnings }) => {
					toast.success("Storage updated");
					showWarnings(warnings);
					onClose();
				},
				onError: showError,
			}
		);
	};

	const busy = edit.isPending;

	return (
		<form
			className="flex min-h-0 flex-1 flex-col"
			onSubmit={e => {
				e.preventDefault();
				save();
			}}
		>
			<FilesDialogBody className="space-y-5">
				<div className="space-y-2">
					<Label htmlFor="edit-nickname">Nickname</Label>
					<Input
						id="edit-nickname"
						value={nickname}
						onChange={e => setNickname(e.target.value)}
						placeholder={providerLabel(account.providerId)}
						maxLength={50}
						disabled={busy}
					/>
					<FieldError error={errors.nickname} />
				</div>

				{isTelegram && (
					<>
						<div className="space-y-2">
							<Label htmlFor="edit-botToken">Bot token</Label>
							<div className="flex gap-2">
								<Input
									id="edit-botToken"
									type="password"
									autoComplete="new-password"
									value={botToken}
									onChange={e => (setBotToken(e.target.value), setChats(null))}
									placeholder={hints.botUsername ? `Keep the current token (@${hints.botUsername})` : "Keep the current token"}
									disabled={busy}
								/>
								<Button
									type="button"
									variant="outline"
									className="shrink-0 rounded-lg"
									onClick={findChats}
									disabled={busy || detect.isPending || !botToken.trim()}
								>
									{detect.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
									Check
								</Button>
							</div>
							{botToken.trim() && <BotCheck result={chats} />}
							<FieldError error={errors.botToken} />
						</div>

						<ChatTypeSelector value={chatType} onChange={setChatType} error={errors.chatType} disabled={busy} />

						<TelegramChatPicker
							chatType={chatType}
							chatId={chatId}
							onChatId={setChatId}
							onChatType={setChatType}
							result={chats}
							finding={detect.isPending}
							onFind={findChats}
							canFind
							error={errors.chatId}
							disabled={busy}
						/>
						{hints.chatTitle && (
							<p className="text-xs text-muted-foreground">
								Now: {hints.chatTitle}
								{hints.chatId ? ` (${hints.chatId})` : ""}
							</p>
						)}
						{chatChanged && (
							<p className="flex items-start gap-2 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
								<Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
								Existing files stay in the old chat; new uploads go to the new one.
							</p>
						)}
						<TelegramAppFields
							apiId={apiId}
							apiHash={apiHash}
							onApiId={setApiId}
							onApiHash={setApiHash}
							errors={errors}
							disabled={busy}
							current={{ apiIdHint: hints.apiIdHint ?? null, mtproto: hints.mtproto ?? null }}
						/>
					</>
				)}

				{isS3 && (
					<>
						<div className="grid gap-4 sm:grid-cols-2">
							<div className="space-y-2">
								<Label htmlFor="edit-accessKeyId">Access Key ID</Label>
								<Input
									id="edit-accessKeyId"
									value={accessKeyId}
									onChange={e => setAccessKeyId(e.target.value)}
									placeholder={hints.accessKeyIdHint ? `Keep current (${hints.accessKeyIdHint})` : "Keep current"}
									autoComplete="off"
									disabled={busy}
								/>
								<FieldError error={errors.accessKeyId} />
							</div>
							<div className="space-y-2">
								<Label htmlFor="edit-secretAccessKey">Secret Access Key</Label>
								<Input
									id="edit-secretAccessKey"
									type="password"
									autoComplete="new-password"
									value={secretAccessKey}
									onChange={e => setSecretAccessKey(e.target.value)}
									placeholder="Keep current"
									disabled={busy}
								/>
								<FieldError error={errors.secretAccessKey} />
							</div>
							<div className="space-y-2">
								<Label htmlFor="edit-region">Region</Label>
								<Input id="edit-region" value={region} onChange={e => setRegion(e.target.value)} disabled={busy} />
								<FieldError error={errors.region} />
							</div>
							<div className="space-y-2">
								<Label htmlFor="edit-endpoint">Endpoint (optional)</Label>
								<Input
									id="edit-endpoint"
									value={endpoint}
									onChange={e => setEndpoint(e.target.value)}
									placeholder="https://… (empty for AWS)"
									disabled={busy}
								/>
								<FieldError error={errors.endpoint} />
							</div>
						</div>
						<div className="flex items-start gap-2">
							<Checkbox
								id="edit-forcePathStyle"
								checked={forcePathStyle}
								onCheckedChange={checked => setForcePathStyle(checked === true)}
								disabled={busy}
								className="mt-0.5"
							/>
							<Label htmlFor="edit-forcePathStyle" className="text-sm font-normal leading-snug">
								Use path-style URLs (needed for MinIO and some S3-compatible servers)
							</Label>
						</div>
						<div className="space-y-1">
							<Label>Bucket</Label>
							<p className="text-sm">{hints.bucketName ?? "—"}</p>
							<p className="text-xs text-muted-foreground">To use another bucket, add a new storage account.</p>
							<FieldError error={errors.bucketName} />
						</div>
					</>
				)}

				{isGoogle && (
					<>
						{account.reconnectCode === "google_client_invalid" && (
							<p role="alert" className="flex items-start gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400">
								<AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
								<span>{GOOGLE_CLIENT_INVALID_TEXT}.</span>
							</p>
						)}
						<div className="space-y-1">
							<Label>OAuth client</Label>
							<p className="font-mono text-sm">{hints.clientIdHint ? `${hints.clientIdHint}.apps.googleusercontent.com` : "Not set yet"}</p>
							<p className="text-xs text-muted-foreground">
								{hints.email ? `Connected as ${hints.email}. ` : ""}Your organization&apos;s Google Cloud OAuth client.
							</p>
						</div>
						{hints.clientIdHint && (
							<div className="space-y-2">
								<Label htmlFor="edit-clientSecret">Replace client secret</Label>
								<Input
									id="edit-clientSecret"
									type="password"
									autoComplete="new-password"
									value={clientSecret}
									onChange={e => setClientSecret(e.target.value)}
									placeholder="Keep the current secret"
									spellCheck={false}
									disabled={busy}
								/>
								<p className="text-xs text-muted-foreground">
									After resetting the secret in Google Cloud. It is checked with Google before it is saved.
								</p>
								<FieldError error={errors.clientSecret} />
							</div>
						)}
						<div className="space-y-3 rounded-lg border border-border/60 p-3">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<p className="text-sm font-medium">Change client: reconnect</p>
								<div className="flex gap-2">
									{hints.clientIdHint && (
										<Button
											type="button"
											variant="outline"
											size="sm"
											className="rounded-lg"
											disabled={busy || reconnect.isPending}
											onClick={() => reconnect.mutate({ returnPath: "/configure/storage", accountId: account.id })}
										>
											<RefreshCw className="mr-2 h-3.5 w-3.5" />
											Reconnect
										</Button>
									)}
									{!changingClient && (
										<Button type="button" variant="outline" size="sm" className="rounded-lg" onClick={() => setChangingClient(true)} disabled={busy}>
											Use another client
										</Button>
									)}
								</div>
							</div>
							<p className="text-xs text-muted-foreground">
								Reconnect signs in to Google again. Another client must belong to the same Google Cloud project, or it cannot see the files
								stored so far.
							</p>
							{changingClient && (
								<div className="space-y-3">
									<div className="space-y-2">
										<Label htmlFor="edit-newClientId">New Client ID</Label>
										<Input
											id="edit-newClientId"
											value={newClientId}
											onChange={e => setNewClientId(e.target.value)}
											placeholder="1234567890-abc123.apps.googleusercontent.com"
											autoComplete="off"
											spellCheck={false}
											disabled={reconnect.isPending}
										/>
										<FieldError error={errors.newClientId} />
									</div>
									<div className="space-y-2">
										<Label htmlFor="edit-newClientSecret">Its client secret</Label>
										<Input
											id="edit-newClientSecret"
											type="password"
											autoComplete="new-password"
											value={newClientSecret}
											onChange={e => setNewClientSecret(e.target.value)}
											spellCheck={false}
											disabled={reconnect.isPending}
										/>
										<FieldError error={errors.newClientSecret} />
									</div>
									<Button
										type="button"
										size="sm"
										className="rounded-lg"
										disabled={reconnect.isPending}
										onClick={() => {
											if (!GOOGLE_CLIENT_ID_PATTERN.test(newClientId.trim())) {
												setErrors({ newClientId: "Paste the Client ID: it ends in .apps.googleusercontent.com" });
												return;
											}
											if (!newClientSecret.trim()) {
												setErrors({ newClientSecret: "Paste the client secret of that OAuth client" });
												return;
											}
											setErrors({});
											reconnect.mutate({
												returnPath: "/configure/storage",
												accountId: account.id,
												clientId: newClientId,
												clientSecret: newClientSecret,
											});
										}}
									>
										{reconnect.isPending && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
										Reconnect with this client
									</Button>
								</div>
							)}
						</div>
					</>
				)}

				{unreachable && (
					<div role="alert" className="space-y-2 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400">
						<p className="flex items-start gap-2">
							<AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
							<span>{unreachable}</span>
						</p>
						<Button type="button" size="sm" variant="outline" className="rounded-lg" disabled={busy} onClick={() => save(true)}>
							Change anyway
						</Button>
					</div>
				)}
				{formError && (
					<p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
						{formError}
					</p>
				)}
			</FilesDialogBody>
			<FilesDialogFooter>
				<Button type="button" variant="outline" onClick={onClose} disabled={busy}>
					Cancel
				</Button>
				<Button type="submit" disabled={busy}>
					{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
					Save
				</Button>
			</FilesDialogFooter>
		</form>
	);
}
