import { AlertTriangle, Check, Loader2, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { FieldError } from "@/app/v2/(version-2)/(home)/files/_components/common/field-error";
import type { DetectChatsResult, TelegramChatType } from "@/app/v2/(version-2)/(home)/files/_hooks/useStorageEdit";

// The chat half of the Telegram form (connect and edit): Group or Channel, with what the bot needs in each, then the
// chat ID, typed in or picked from the chats the bot can see ("Find my chats").

const TYPES: { value: TelegramChatType; label: string; hint: string }[] = [
	{ value: "group", label: "Group", hint: 'Add the bot to the group as an admin with "Delete messages".' },
	{
		value: "channel",
		label: "Channel",
		hint: 'Add the bot to the channel as an admin with "Post messages" and "Delete messages of others".',
	},
];

export function ChatTypeSelector({
	value,
	onChange,
	error,
	disabled,
}: {
	value: TelegramChatType | undefined;
	onChange: (value: TelegramChatType) => void;
	error?: string;
	disabled?: boolean;
}) {
	const current = TYPES.find(t => t.value === value);
	return (
		<div className="space-y-2">
			<Label>Chat type</Label>
			<div className="grid grid-cols-2 gap-1 rounded-lg border border-border/60 p-1" role="radiogroup" aria-label="Chat type">
				{TYPES.map(t => (
					<button
						key={t.value}
						type="button"
						role="radio"
						aria-checked={value === t.value}
						disabled={disabled}
						onClick={() => onChange(t.value)}
						className={cn(
							"h-8 rounded-md text-sm transition-colors disabled:opacity-50",
							value === t.value ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:text-foreground"
						)}
					>
						{t.label}
					</button>
				))}
			</div>
			<p className="text-xs text-muted-foreground">{current ? current.hint : "Choose where the files go."}</p>
			<FieldError error={error} />
		</div>
	);
}

/** Why the bot can't use a chat, or null when it has both rights. */
function missingRights(chat: DetectChatsResult["chats"][number]): string | null {
	if (chat.canPost && chat.canDelete) return null;
	const missing = [!chat.canPost && (chat.type === "channel" ? "Post messages" : "send files"), !chat.canDelete && "Delete messages"]
		.filter(Boolean)
		.join(" and ");
	return `The bot is missing: ${missing}`;
}

export function TelegramChatPicker({
	chatType,
	chatId,
	onChatId,
	onChatType,
	result,
	finding,
	onFind,
	canFind,
	error,
	disabled,
}: {
	chatType: TelegramChatType | undefined;
	chatId: string;
	onChatId: (value: string) => void;
	onChatType: (value: TelegramChatType) => void;
	result: DetectChatsResult | null;
	finding: boolean;
	onFind: () => void;
	/** A token is entered (or an existing account's token can be used). */
	canFind: boolean;
	error?: string;
	disabled?: boolean;
}) {
	const chats = (result?.chats ?? []).filter(c => !chatType || c.type === chatType);
	return (
		<div className="space-y-2">
			<Label htmlFor="chatId">Chat ID</Label>
			<div className="flex gap-2">
				<Input
					id="chatId"
					value={chatId}
					onChange={e => onChatId(e.target.value)}
					placeholder="-1001234567890 or @channelname"
					disabled={disabled}
					autoComplete="off"
				/>
				<Button
					type="button"
					variant="outline"
					className="shrink-0 gap-1.5 rounded-lg"
					onClick={onFind}
					disabled={disabled || finding || !canFind}
					title={canFind ? undefined : "Enter the bot token first"}
				>
					{finding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
					Find my chats
				</Button>
			</div>
			<p className="text-xs text-muted-foreground">
				Pick a chat below, or type its ID (-100…) or @username yourself.
			</p>
			<FieldError error={error} />

			{result?.reason === "webhook" && (
				<p className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
					Couldn&apos;t list chats automatically (this bot uses a webhook); enter the chat ID.
				</p>
			)}
			{result?.reason === "no_updates" && (
				<p className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
					Telegram only keeps the last 24 hours of activity. Post a message in the chat (or remove and add the bot again),
					then Find my chats again; or enter the chat ID.
				</p>
			)}
			{result && !result.reason && chats.length === 0 && (
				<p className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
					The bot isn&apos;t in any {chatType ?? "group or channel"} it can see yet. Add it, post a message there, and try
					again; or enter the chat ID.
				</p>
			)}

			{chats.length > 0 && (
				<ul className="max-h-56 divide-y divide-border/40 overflow-y-auto rounded-lg border border-border/60">
					{chats.map(chat => {
						const problem = missingRights(chat);
						const picked = chat.id === chatId.trim();
						return (
							<li key={chat.id}>
								<button
									type="button"
									disabled={disabled}
									onClick={() => {
										onChatId(chat.id);
										onChatType(chat.type);
									}}
									className={cn(
										"flex w-full items-start gap-2 px-3 py-2 text-left transition-colors hover:bg-accent/50",
										picked && "bg-accent"
									)}
								>
									<span className="min-w-0 flex-1">
										<span className="flex items-center gap-1.5">
											<span className="truncate text-sm font-medium">{chat.title}</span>
											<Badge variant="secondary" className="h-5 px-1.5 text-[10px] capitalize">
												{chat.kind === "supergroup" ? "Group" : chat.type}
											</Badge>
										</span>
										<span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[11px] text-muted-foreground">
											<Right ok={chat.canPost} label="Post" />
											<Right ok={chat.canDelete} label="Delete" />
											<span className="font-mono">{chat.id}</span>
										</span>
										{problem && (
											<span className="mt-1 flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400">
												<AlertTriangle className="h-3 w-3 shrink-0" />
												{problem}
											</span>
										)}
									</span>
									{picked && <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />}
								</button>
							</li>
						);
					})}
				</ul>
			)}
		</div>
	);
}

function Right({ ok, label }: { ok: boolean; label: string }) {
	return (
		<span className={cn("inline-flex items-center gap-0.5", ok ? "text-emerald-600 dark:text-emerald-400" : "text-destructive")}>
			{ok ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
			{label}
		</span>
	);
}

/** "✓ @bot" after a token check, next to the token field. */
export function BotCheck({ result }: { result: DetectChatsResult | null }) {
	if (!result) return null;
	return (
		<p className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
			<Check className="h-3.5 w-3.5" /> Token works: @{result.bot.username}
		</p>
	);
}
