import { UploadButton } from "@/app/v2/(version-2)/(home)/files/_components/upload-button";
import { FileBreadcrumb } from "./file-path";

/** The Files page header, like the mail and calendar headers: where you are, and "New". */
export function Header() {
	return (
		<header className="flex h-12 shrink-0 items-center gap-2 border-b border-border/40 bg-background px-3 md:px-4">
			<FileBreadcrumb />
			<UploadButton name="New" />
		</header>
	);
}
