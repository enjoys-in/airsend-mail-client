import { useState } from "react";
import { ChevronDown, ExternalLink } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { FieldError } from "@/app/v2/(version-2)/(home)/files/_components/common/field-error";
import { cn } from "@/lib/utils";

// "Advanced": the organization's own Telegram app (API ID + API hash from my.telegram.org/apps). With it files move over
// MTProto, up to 2000 MB each; without it the storage uses the Telegram Bot API only (50 MB uploads, 20 MB downloads).
// The hash is write-only: what is typed lives in the form's state only, and is never cached or persisted.

export const MY_TELEGRAM_APPS = "https://my.telegram.org/apps";

/** The badge for a Telegram storage without its own app (`hints.mtproto === false`). */
export function BotApiOnlyBadge({ className }: { className?: string }) {
	return (
		<Badge
			variant="outline"
			className={cn("h-5 border-sky-500/40 px-1.5 text-[10px] font-normal text-sky-700 dark:text-sky-400", className)}
			title="No Telegram API ID / API hash: files up to 50 MB can be uploaded and up to 20 MB downloaded"
		>
			Bot API only (≤50 MB)
		</Badge>
	);
}

type Props = {
	apiId: string;
	apiHash: string;
	onApiId: (value: string) => void;
	onApiHash: (value: string) => void;
	errors?: Partial<Record<string, string>>;
	disabled?: boolean;
	/** An existing account: its API ID's last digits and whether it has an app (the hash is never shown). */
	current?: { apiIdHint: string | null; mtproto: boolean | null };
};

export function TelegramAppFields({ apiId, apiHash, onApiId, onApiHash, errors = {}, disabled, current }: Props) {
	const [open, setOpen] = useState(!!errors.apiId || !!errors.apiHash);
	const expanded = open || !!errors.apiId || !!errors.apiHash;
	const hasApp = !!current?.mtproto;

	return (
		<div className="rounded-lg border border-border/60">
			<button
				type="button"
				className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm font-medium"
				aria-expanded={expanded}
				onClick={() => setOpen(value => !value)}
			>
				<span className="flex flex-wrap items-center gap-2">
					Advanced: Telegram API ID and API hash (from my.telegram.org)
					{current && (hasApp ? <Badge variant="secondary" className="h-5 px-1.5 text-[10px] font-normal">MTProto, up to 2000 MB</Badge> : <BotApiOnlyBadge />)}
				</span>
				<ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform", expanded && "rotate-180")} />
			</button>
			{expanded && (
				<div className="space-y-3 border-t border-border/60 px-3 py-3">
					<p className="text-xs text-muted-foreground">
						Needed for files over 50 MB. Without them this storage uses the Telegram Bot API only: uploads up to 50 MB and downloads up
						to 20 MB. With them, files up to 2000 MB move over MTProto. Create an app at{" "}
						<a href={MY_TELEGRAM_APPS} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-medium text-primary hover:underline">
							my.telegram.org/apps
							<ExternalLink className="h-3 w-3" />
						</a>{" "}
						(sign in, API development tools) and copy its api_id and api_hash.
					</p>
					<div className="grid gap-3 sm:grid-cols-2">
						<div className="space-y-2">
							<Label htmlFor="telegram-apiId">API ID</Label>
							<Input
								id="telegram-apiId"
								inputMode="numeric"
								value={apiId}
								onChange={e => onApiId(e.target.value)}
								placeholder={current?.apiIdHint ? `Keep current (${current.apiIdHint})` : "12345678"}
								autoComplete="off"
								disabled={disabled}
							/>
							<FieldError error={errors.apiId} />
						</div>
						<div className="space-y-2">
							<Label htmlFor="telegram-apiHash">API hash</Label>
							<Input
								id="telegram-apiHash"
								type="password"
								value={apiHash}
								onChange={e => onApiHash(e.target.value)}
								placeholder={hasApp ? "Keep the current hash" : "32 characters"}
								autoComplete="new-password"
								spellCheck={false}
								disabled={disabled}
							/>
							<FieldError error={errors.apiHash} />
						</div>
					</div>
					<p className="text-xs text-muted-foreground">Checked by logging the bot in through it. The hash is stored encrypted and never shown again.</p>
				</div>
			)}
		</div>
	);
}
