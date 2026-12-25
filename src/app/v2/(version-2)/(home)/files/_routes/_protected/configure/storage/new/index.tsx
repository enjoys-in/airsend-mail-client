import { Link, createFileRoute } from "@tanstack/react-router";
import { AlertCircle, ChevronRight, Loader2 } from "lucide-react";
import { useState } from "react";

import { GoogleDriveIcon, S3Icon, TelegramIcon } from "@/app/v2/(version-2)/(home)/files/_components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	useConnectGoogle,
	useGoogleConnectReturn,
	useGoogleDriveAvailable,
	useStorageProviders,
} from "@/app/v2/(version-2)/(home)/files/_hooks/useGoogleDrive";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { S3_SERVICES } from "@/app/v2/(version-2)/(home)/files/_lib/s3-services";

export const Route = createFileRoute("/_protected/configure/storage/new/")({
	component: ChooseStorageKind,
});

const rowClass =
	"hover:bg-accent focus-visible:ring-ring flex items-center gap-3 rounded-lg border p-4 text-left transition-colors outline-none focus-visible:ring-2";

function ChooseStorageKind() {
	const googleAvailable = useGoogleDriveAvailable();
	// Only when the server says so (an older server has no GET /api/providers: Telegram stays offered as before).
	const { data: providers } = useStorageProviders();
	const telegramUnavailable = providers?.find(p => p.id === "telegram")?.available === false;
	const [googleError, setGoogleError] = useState<string | null>(null);
	// Google sends the browser back here after the consent screen.
	useGoogleConnectReturn(setGoogleError);

	return (
		<div className="space-y-6">
			<div>
				<h2 className="text-xl font-semibold">Add storage</h2>
				<p className="text-muted-foreground text-sm">Choose where your organization&apos;s files are kept.</p>
			</div>

			<Card className="rounded-xl border-border/60 shadow-none">
				<CardHeader>
					<CardTitle className="flex items-center gap-2 text-base font-semibold">
						<S3Icon className="h-5 w-5" />
						S3-compatible storage
					</CardTitle>
					<CardDescription>A bucket you own, at Amazon or at any provider that speaks the S3 API.</CardDescription>
				</CardHeader>
				<CardContent className="grid gap-3 sm:grid-cols-2">
					{S3_SERVICES.map(service => (
						<Link key={service.id} to="/configure/storage/new/s3" search={{ service: service.id }} className={rowClass}>
							<span className="flex min-w-0 flex-1 flex-col">
								<span className="text-sm font-medium">{service.label}</span>
								<span className="text-muted-foreground truncate text-xs">{service.description}</span>
							</span>
							<ChevronRight className="text-muted-foreground h-4 w-4 shrink-0" />
						</Link>
					))}
				</CardContent>
			</Card>

			<Card className="rounded-xl border-border/60 shadow-none">
				<CardHeader>
					<CardTitle className="flex items-center gap-2 text-base font-semibold">
						<TelegramIcon className="h-5 w-5" />
						Telegram
					</CardTitle>
					<CardDescription>Keep files in a chat or channel through your own bot.</CardDescription>
				</CardHeader>
				<CardContent>
					{telegramUnavailable ? (
						<p className="rounded-lg bg-muted/60 px-3 py-2 text-sm text-muted-foreground">
							Telegram storage isn&apos;t set up on this files server.
						</p>
					) : (
						<Link to="/configure/storage/new/telegram" className={rowClass}>
							<span className="flex min-w-0 flex-1 flex-col">
								<span className="text-sm font-medium">Connect a Telegram group or channel</span>
								<span className="text-muted-foreground text-xs">Needs a bot token and the group or channel</span>
							</span>
							<ChevronRight className="text-muted-foreground h-4 w-4 shrink-0" />
						</Link>
					)}
				</CardContent>
			</Card>

			{(googleAvailable || googleError) && <GoogleDriveCard error={googleError} />}
		</div>
	);
}

/** Google Drive: one button that starts Google's consent screen; Google comes back to this page. */
function GoogleDriveCard({ error }: { error: string | null }) {
	const connect = useConnectGoogle();
	const [nickname, setNickname] = useState("");

	return (
		<Card className="rounded-xl border-border/60 shadow-none">
			<CardHeader>
				<CardTitle className="flex items-center gap-2 text-base font-semibold">
					<GoogleDriveIcon className="h-5 w-5" />
					Google Drive
				</CardTitle>
				<CardDescription>Keep files in a Google Drive you sign in to. You can disconnect it at any time.</CardDescription>
			</CardHeader>
			<CardContent className="space-y-4">
				{error && (
					<p role="alert" className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
						<AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
						<span>{error}</span>
					</p>
				)}
				<div className="flex flex-col gap-3 sm:flex-row sm:items-end">
					<div className="flex-1 space-y-2">
						<Label htmlFor="google-nickname">Nickname (optional)</Label>
						<Input
							id="google-nickname"
							value={nickname}
							onChange={e => setNickname(e.target.value)}
							placeholder="e.g. Team Drive"
							maxLength={50}
						/>
					</div>
					<Button
						className="rounded-lg"
						disabled={connect.isPending}
						onClick={() => connect.mutate({ returnPath: "/configure/storage/new", nickname })}
					>
						{connect.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleDriveIcon className="h-4 w-4" />}
						Connect Google Drive
					</Button>
				</div>
			</CardContent>
		</Card>
	);
}
