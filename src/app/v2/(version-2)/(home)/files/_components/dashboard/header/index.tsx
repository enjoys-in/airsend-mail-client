import { UploadButton } from "@/app/v2/(version-2)/(home)/files/_components/upload-button";
import { MobileFilesSidebar } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/sidebar";
import { FileBreadcrumb } from "./file-path";

/** The Files page header, like the mail and calendar headers: (phones) the menu, where you are, and "New". */
export function Header() {
	return (
		<header className="flex h-12 shrink-0 items-center gap-2 border-b border-border/40 bg-background px-3 md:px-4">
			<MobileFilesSidebar />
			<FileBreadcrumb />
			<UploadButton name="New" />
		</header>
	);
}
