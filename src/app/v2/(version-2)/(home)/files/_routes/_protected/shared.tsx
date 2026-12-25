import { createFileRoute } from "@tanstack/react-router";
import { Users } from "lucide-react";
import { AccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import { DefaultAccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/default-account-provider";
import { UserInfoProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/user-info-provider";
import { FilesPageFrame } from "@/app/v2/(version-2)/(home)/files/_components/files-page-frame";
import { SharedWithMeView } from "@/app/v2/(version-2)/(home)/files/_components/shared/shared-with-me-view";

// /v2/files/shared: the files people in the organization shared with you, as a page (it used to be a dialog).
export const Route = createFileRoute("/_protected/shared")({
	component: SharedPage,
});

function SharedPage() {
	return (
		<AccountProvider>
			<UserInfoProvider>
				<DefaultAccountProvider>
					<FilesPageFrame
						layout="list"
						icon={<Users />}
						title="Shared with me"
						description="Files people in your organization shared with you."
					>
						<SharedWithMeView />
					</FilesPageFrame>
				</DefaultAccountProvider>
			</UserInfoProvider>
		</AccountProvider>
	);
}
