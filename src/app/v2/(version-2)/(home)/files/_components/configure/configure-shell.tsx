import type { ReactNode } from "react";
import { HardDrive, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrganization, type OrganizationRole } from "@/app/v2/(version-2)/(home)/files/_lib/session";
import { FilesPageFrame } from "@/app/v2/(version-2)/(home)/files/_components/files-page-frame";

const ROLE_LABEL: Record<OrganizationRole, string> = { owner: "Owner", admin: "Admin", member: "Member" };

/**
 * Frame of the /configure routes (the storage list, Add storage and its S3 / Telegram / Google pages): the Files sidebar,
 * where Storage and Add storage are plain items, and one header with the user's role in the organization. No inner menu.
 */
export function ConfigureShell({ children }: { children: ReactNode }) {
	const { organization, canManageStorage, isPending } = useOrganization();

	return (
		<FilesPageFrame
			icon={<HardDrive />}
			title="Storage"
			description={organization ? `Storage for ${organization.name}` : "Storage for your organization"}
			badge={
				isPending ? (
					<Skeleton className="h-6 w-20 rounded-full" />
				) : (
					organization && (
						<Badge variant={canManageStorage ? "default" : "secondary"} className="gap-1 whitespace-nowrap">
							<ShieldCheck className="h-3 w-3" />
							{ROLE_LABEL[organization.role]}
						</Badge>
					)
				)
			}
		>
			{children}
		</FilesPageFrame>
	);
}
