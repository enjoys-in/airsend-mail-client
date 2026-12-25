"use client";

import { Users } from "lucide-react";
import { FilesPageFrame } from "@/app/v2/(version-2)/(home)/files/_components/files-page-frame";
import { SharedWithMeView } from "@/app/v2/(version-2)/(home)/files/_components/shared/shared-with-me-view";

// /v2/files/shared: the files people in the organization shared with you, as a page (it used to be a dialog).
export default function SharedPage() {
	return (
		<FilesPageFrame
			layout="list"
			icon={<Users />}
			title="Shared with me"
			description="Files people in your organization shared with you."
		>
			<SharedWithMeView />
		</FilesPageFrame>
	);
}
