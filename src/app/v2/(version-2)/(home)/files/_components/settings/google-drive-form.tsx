import { useState } from "react";
import { Check, Copy, ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GoogleDriveIcon } from "@/app/v2/(version-2)/(home)/files/_components/icons";
import { FieldError } from "@/app/v2/(version-2)/(home)/files/_components/common/field-error";
import { useConnectGoogle, useGoogleClientSetup } from "@/app/v2/(version-2)/(home)/files/_hooks/useGoogleDrive";

// Google Drive, bring your own key: the organization's own Google Cloud OAuth client (Client ID + Client secret).
// What is typed here lives only in this form's state: it is POSTed to the files server once (never in a URL) and never
// cached, persisted or logged.

/** A Google OAuth client id: "<number>-<random>.apps.googleusercontent.com". */
export const GOOGLE_CLIENT_ID_PATTERN = /^[0-9]+-[0-9A-Za-z_]+\.apps\.googleusercontent\.com$/;

/** A value to paste into the Google Cloud console, with a copy button. */
export function CopyField({ id, label, value }: { id: string; label: string; value: string }) {
	const [copied, setCopied] = useState(false);
	const copy = () =>
		navigator.clipboard.writeText(value).then(
			() => {
				setCopied(true);
				toast.success(`${label} copied`);
				setTimeout(() => setCopied(false), 1500);
			},
			() => toast.error("Could not copy")
		);
	return (
		<div className="space-y-1">
			<Label htmlFor={id} className="text-xs text-muted-foreground">
				{label}
			</Label>
			<div className="flex gap-2">
				<Input id={id} value={value} readOnly className="font-mono text-xs" onFocus={e => e.currentTarget.select()} />
				<Button type="button" variant="outline" size="icon" className="shrink-0 rounded-lg" onClick={copy} aria-label={`Copy ${label}`}>
					{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
				</Button>
			</div>
		</div>
	);
}

/** How to create the OAuth client in Google Cloud, with the two URIs to register. */
export function GoogleClientSetupGuide() {
	const { redirectUri, javascriptOrigin } = useGoogleClientSetup();
	const consoleLink = (href: string, text: string) => (
		<a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-medium text-primary hover:underline">
			{text}
			<ExternalLink className="h-3 w-3" />
		</a>
	);
	return (
		<div className="space-y-4 rounded-lg border border-border/60 bg-muted/30 p-4">
			<ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
				<li>
					In the {consoleLink("https://console.cloud.google.com/projectcreate", "Google Cloud console")}, create a project (or pick
					one).
				</li>
				<li>
					Enable the {consoleLink("https://console.cloud.google.com/apis/library/drive.googleapis.com", "Google Drive API")} for it.
				</li>
				<li>
					Set up the {consoleLink("https://console.cloud.google.com/auth/overview", "OAuth consent screen")}: audience{" "}
					<strong>External</strong> (or Internal for a Google Workspace organization), with only the{" "}
					<code className="rounded bg-muted px-1 text-xs">drive.file</code> scope, then <strong>Publish</strong> it. While it is
					in Testing, only its test users can connect and access expires after 7 days.
				</li>
				<li>
					Create an {consoleLink("https://console.cloud.google.com/auth/clients/create", "OAuth client")} of type{" "}
					<strong>Web application</strong>, with this authorized redirect URI and JavaScript origin:
				</li>
			</ol>
			<div className="grid gap-3">
				<CopyField id="google-redirect-uri" label="Authorized redirect URI" value={redirectUri} />
				{javascriptOrigin && <CopyField id="google-js-origin" label="Authorized JavaScript origin" value={javascriptOrigin} />}
			</div>
			<p className="text-xs text-muted-foreground">
				Then copy the client&apos;s <strong>Client ID</strong> and <strong>Client secret</strong> below. AirSend only sees the
				files it creates, in an &ldquo;AirSend Files&rdquo; folder of the Drive.
			</p>
		</div>
	);
}

type Errors = Partial<Record<"clientId" | "clientSecret" | "nickname", string>>;

/** Client ID, Client secret and an optional nickname; "Connect Google Drive" goes to Google's consent screen. */
export function GoogleDriveForm({ returnPath }: { returnPath: string }) {
	const [clientId, setClientId] = useState("");
	const [clientSecret, setClientSecret] = useState("");
	const [nickname, setNickname] = useState("");
	const [errors, setErrors] = useState<Errors>({});
	const connect = useConnectGoogle({ onFieldError: error => setErrors({ [error.field as keyof Errors]: error.message }) });

	const submit = () => {
		const next: Errors = {};
		if (!GOOGLE_CLIENT_ID_PATTERN.test(clientId.trim())) next.clientId = "Paste the Client ID: it ends in .apps.googleusercontent.com";
		if (!clientSecret.trim()) next.clientSecret = "Paste the Client secret of that OAuth client";
		setErrors(next);
		if (Object.keys(next).length) return;
		connect.mutate({ returnPath, nickname, clientId, clientSecret });
	};

	const busy = connect.isPending;
	return (
		<form
			className="space-y-4"
			autoComplete="off"
			onSubmit={e => {
				e.preventDefault();
				submit();
			}}
		>
			<div className="space-y-2">
				<Label htmlFor="google-client-id">Client ID</Label>
				<Input
					id="google-client-id"
					value={clientId}
					onChange={e => setClientId(e.target.value)}
					placeholder="1234567890-abc123.apps.googleusercontent.com"
					autoComplete="off"
					spellCheck={false}
					disabled={busy}
				/>
				<FieldError error={errors.clientId} />
			</div>
			<div className="space-y-2">
				<Label htmlFor="google-client-secret">Client secret</Label>
				<Input
					id="google-client-secret"
					type="password"
					value={clientSecret}
					onChange={e => setClientSecret(e.target.value)}
					placeholder="GOCSPX-…"
					autoComplete="new-password"
					spellCheck={false}
					disabled={busy}
				/>
				<p className="text-xs text-muted-foreground">Stored encrypted on the files server and never shown again.</p>
				<FieldError error={errors.clientSecret} />
			</div>
			<div className="space-y-2">
				<Label htmlFor="google-nickname">Nickname (optional)</Label>
				<Input
					id="google-nickname"
					value={nickname}
					onChange={e => setNickname(e.target.value)}
					placeholder="e.g. Team Drive"
					maxLength={50}
					disabled={busy}
				/>
				<FieldError error={errors.nickname} />
			</div>
			<div className="flex justify-end">
				<Button type="submit" className="rounded-lg" disabled={busy}>
					{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleDriveIcon className="h-4 w-4" />}
					Connect Google Drive
				</Button>
			</div>
		</form>
	);
}
