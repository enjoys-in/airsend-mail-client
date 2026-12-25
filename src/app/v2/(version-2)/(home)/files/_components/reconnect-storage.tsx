import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GoogleDriveIcon } from "@/app/v2/(version-2)/(home)/files/_components/icons";
import { useAccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import { useUserInfoProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/user-info-provider";
import { useOrganization } from "@/app/v2/(version-2)/(home)/files/_lib/session";
import { useConnectGoogle } from "@/app/v2/(version-2)/(home)/files/_hooks/useGoogleDrive";

/**
 * The open storage answered 401 `reconnect_required` (its Google grant was revoked): owners and admins can connect it
 * again from here; everyone else is told whom to ask. The user stays signed in.
 */
export function ReconnectStorage() {
	const { providerId, accountId } = useAccountProvider();
	const { accounts } = useUserInfoProvider();
	const { canManageStorage } = useOrganization();
	const connect = useConnectGoogle();
	const account = accounts?.find(a => a.providerId === providerId && a.accountId === accountId);

	return (
		<div role="alert" className="flex h-full min-h-64 items-center justify-center p-6">
			<div className="flex max-w-sm flex-col items-center gap-4 text-center">
				<div className="flex size-12 items-center justify-center rounded-2xl bg-muted/50">
					<GoogleDriveIcon className="size-6" />
				</div>
				<div className="space-y-1">
					<h2 className="text-base font-semibold">This storage needs to be reconnected</h2>
					<p className="text-sm text-muted-foreground">
						{canManageStorage
							? "Access to this Google Drive was revoked or has expired. Connect it again to keep using it."
							: "Access to this Google Drive was revoked or has expired. Ask an owner or admin to reconnect it."}
					</p>
				</div>
				{canManageStorage && account && (
					<Button
						className="rounded-lg"
						disabled={connect.isPending}
						onClick={() => connect.mutate({ returnPath: "/configure/storage", accountId: account.id })}
					>
						{connect.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
						Reconnect Google Drive
					</Button>
				)}
			</div>
		</div>
	);
}
