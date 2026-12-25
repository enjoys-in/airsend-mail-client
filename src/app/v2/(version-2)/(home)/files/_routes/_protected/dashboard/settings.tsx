import { Link, createFileRoute } from "@tanstack/react-router";
import { HardDrive, Settings } from "lucide-react";

import { useUserInfoProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/user-info-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useOrganization } from "@/app/v2/(version-2)/(home)/files/_lib/session";

import { OrganizationSection } from "@/app/v2/(version-2)/(home)/files/_components/settings/organization-section";
import { ProfileSection } from "@/app/v2/(version-2)/(home)/files/_components/settings/profile-section";
import { FilesPageFrame } from "@/app/v2/(version-2)/(home)/files/_components/files-page-frame";

export const Route = createFileRoute("/_protected/dashboard/settings")({
	component: SettingsPage,
});

function SettingsPage() {
	const { user } = useUserInfoProvider();
	const { organization, canManageStorage } = useOrganization();

	return (
		<FilesPageFrame icon={<Settings />} title="Settings" description="Manage your account settings and preferences">
			<div className="space-y-6">
				<ProfileSection name={user?.name || ""} email={user?.email || ""} previewUrl={user?.image || null} />

				<OrganizationSection organization={organization} />

				<Card className="rounded-xl border-border/60 shadow-none">
					<CardHeader>
						<CardTitle className="text-base font-semibold">Organization storage</CardTitle>
						<CardDescription>
							{canManageStorage
								? "Connect, rename or remove where your organization keeps its files."
								: "See where your organization keeps its files. Only an owner or admin can change it."}
						</CardDescription>
					</CardHeader>
					<CardContent>
						<Button asChild variant="outline">
							<Link to="/configure/storage">
								<HardDrive className="mr-2 h-4 w-4" />
								{canManageStorage ? "Manage storage" : "View storage"}
							</Link>
						</Button>
					</CardContent>
				</Card>
			</div>
		</FilesPageFrame>
	);
}
