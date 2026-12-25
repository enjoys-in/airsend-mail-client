import { Link, createFileRoute } from "@tanstack/react-router";
import { Check, HardDrive, Minus, Plus, ShieldCheck } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ServiceUnavailable } from "@/app/v2/(version-2)/(home)/files/_components/service-unavailable";
import { isServiceUnavailable } from "@/app/v2/(version-2)/(home)/files/_lib/service-unavailable";
import { OrgAccessDenied } from "@/app/v2/(version-2)/(home)/files/_components/org-access-denied";
import { OrgStorageSection } from "@/app/v2/(version-2)/(home)/files/_components/settings/org-storage-section";
import { useUserInfoProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/user-info-provider";
import { useStorageActions } from "@/app/v2/(version-2)/(home)/files/_hooks/useStorageActions";
import { useOrganization } from "@/app/v2/(version-2)/(home)/files/_lib/session";
import { useGoogleConnectReturn } from "@/app/v2/(version-2)/(home)/files/_hooks/useGoogleDrive";

export const Route = createFileRoute("/_protected/configure/storage/")({
	component: StoragePage,
});

/** What each kind of member can do with the organization's storage. Mirrors the backend's rules. */
const CAPABILITIES: { label: string; managers: boolean }[] = [
	{ label: "Browse and upload files in the default storage", managers: false },
	{ label: "See which storage the organization uses", managers: false },
	{ label: "Connect storage", managers: true },
	{ label: "Rename storage and choose the default", managers: true },
	{ label: "Remove storage", managers: true },
];

function StoragePage() {
	const { accounts, error, refreshAccounts } = useUserInfoProvider();
	const { canManageStorage, organization } = useOrganization();
	const { isSettingDefault, disconnect, makeDefault, rename } = useStorageActions();
	// A reconnect from this page comes back here.
	useGoogleConnectReturn();

	if (error) {
		if (isServiceUnavailable(error)) return <ServiceUnavailable onRetry={() => void refreshAccounts()} />;
		return (
			<OrgAccessDenied
				title="Couldn't load the storage"
				message={error.message || "The files service could not be reached."}
				onRetry={() => void refreshAccounts()}
			/>
		);
	}

	// The stored list (files:accounts) shows at once; the skeleton only when there is nothing yet.
	if (!accounts) return <StoragePageSkeleton />;

	return (
		<div className="space-y-4">
			<AccessCard canManage={canManageStorage} role={organization?.role} />

			{accounts.length === 0 ? (
				<EmptyStorage canManage={canManageStorage} />
			) : (
				<OrgStorageSection
					accounts={accounts}
					canManage={canManageStorage}
					isSettingDefault={isSettingDefault}
					onDisconnect={disconnect}
					onSetDefault={makeDefault}
					onUpdateAccount={rename}
				/>
			)}
		</div>
	);
}

/** One line saying who decides; "What can I do?" opens the list of what each role may do. */
function AccessCard({ canManage, role }: { canManage: boolean; role?: string }) {
	const [open, setOpen] = useState(false);
	return (
		<div className="rounded-2xl border border-border/60 bg-card/60 px-5 py-3">
			<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
				<ShieldCheck className="h-4 w-4 shrink-0 text-muted-foreground" />
				<p className="min-w-0 flex-1 text-sm">
					<span className="font-medium">
						{canManage ? "You manage this organization's storage." : "You use this organization's storage."}
					</span>{" "}
					<span className="text-muted-foreground">
						{canManage
							? `As ${role === "owner" ? "the owner" : "an admin"}, you decide where everyone's files are kept.`
							: "An owner or admin decides where files are kept. Ask them if you need it changed."}
					</span>
				</p>
				<button
					type="button"
					onClick={() => setOpen(!open)}
					aria-expanded={open}
					className="shrink-0 text-xs font-medium text-primary hover:underline"
				>
					{open ? "Hide" : "What can I do?"}
				</button>
			</div>
			{open && (
				<ul className="mt-3 space-y-2 border-t border-border/40 pt-3 text-sm">
					{CAPABILITIES.map(item => {
						const allowed = !item.managers || canManage;
						return (
							<li key={item.label} className={allowed ? "flex items-center gap-2" : "text-muted-foreground flex items-center gap-2"}>
								{allowed ? <Check className="h-4 w-4 text-green-500" /> : <Minus className="h-4 w-4" />}
								<span>{item.label}</span>
								{!allowed && <span className="text-xs">(owner or admin)</span>}
							</li>
						);
					})}
				</ul>
			)}
		</div>
	);
}

function EmptyStorage({ canManage }: { canManage: boolean }) {
	return (
		<Card className="rounded-2xl border-border/60 bg-card/60 shadow-none">
			<CardContent className="flex flex-col items-center gap-4 py-10 text-center">
				<HardDrive className="text-muted-foreground h-12 w-12" />
				{canManage ? (
					<>
						<div className="space-y-1">
							<h2 className="text-lg font-semibold">Connect your organization&apos;s storage</h2>
							<p className="text-muted-foreground max-w-md text-sm">
								Files are kept in your organization&apos;s own S3-compatible bucket or Telegram chat. Add it once and everyone in
								the organization uses it.
							</p>
						</div>
						<Button asChild>
							<Link to="/configure/storage/new">
								<Plus className="mr-2 h-4 w-4" />
								Add storage
							</Link>
						</Button>
					</>
				) : (
					<div className="space-y-1">
						<h2 className="text-lg font-semibold">No storage yet</h2>
						<p className="text-muted-foreground max-w-md text-sm">
							Your organization has not connected storage yet. Ask an owner or admin to set it up.
						</p>
					</div>
				)}
			</CardContent>
		</Card>
	);
}

function StoragePageSkeleton() {
	return (
		<div className="space-y-6" aria-busy="true" aria-label="Loading storage">
			<Skeleton className="h-52 w-full rounded-xl" />
			<Skeleton className="h-64 w-full rounded-xl" />
		</div>
	);
}
