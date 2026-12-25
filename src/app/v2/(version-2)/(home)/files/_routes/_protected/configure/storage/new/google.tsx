import { Link, createFileRoute } from "@tanstack/react-router";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { useState } from "react";

import { GoogleDriveIcon } from "@/app/v2/(version-2)/(home)/files/_components/icons";
import { GoogleClientSetupGuide, GoogleDriveForm } from "@/app/v2/(version-2)/(home)/files/_components/settings/google-drive-form";
import { useGoogleConnectReturn } from "@/app/v2/(version-2)/(home)/files/_hooks/useGoogleDrive";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/_protected/configure/storage/new/google")({
	component: ConnectGoogleDrive,
});

const RETURN_PATH = "/configure/storage/new/google";

function ConnectGoogleDrive() {
	const [error, setError] = useState<string | null>(null);
	// Google sends the browser back here after the consent screen.
	useGoogleConnectReturn(setError);

	return (
		<div className="space-y-6">
			<div className="space-y-1">
				<Link
					to="/configure/storage/new"
					className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
				>
					<ArrowLeft className="h-3.5 w-3.5" />
					All storage types
				</Link>
				<h2 className="flex items-center gap-2 text-xl font-semibold">
					<GoogleDriveIcon className="h-6 w-6" />
					Connect Google Drive
				</h2>
				<p className="text-muted-foreground text-sm">
					Files are kept in a Google Drive, through your organization&apos;s own Google Cloud OAuth client.
				</p>
			</div>

			{error && (
				<p role="alert" className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
					<AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
					<span>{error}</span>
				</p>
			)}

			<Card className="rounded-xl border-border/60 shadow-none">
				<CardHeader>
					<CardTitle className="text-base font-semibold">1. Create your OAuth client</CardTitle>
					<CardDescription>Once per organization, in your own Google Cloud project.</CardDescription>
				</CardHeader>
				<CardContent>
					<GoogleClientSetupGuide />
				</CardContent>
			</Card>

			<Card className="rounded-xl border-border/60 shadow-none">
				<CardHeader>
					<CardTitle className="text-base font-semibold">2. Connect</CardTitle>
					<CardDescription>Google asks you to allow access, then brings you back here.</CardDescription>
				</CardHeader>
				<CardContent>
					<GoogleDriveForm returnPath={RETURN_PATH} />
				</CardContent>
			</Card>
		</div>
	);
}
