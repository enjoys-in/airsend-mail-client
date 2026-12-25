import { useSearch } from "@tanstack/react-router";
import { UploadButton } from "@/app/v2/(version-2)/(home)/files/_components/upload-button";
import { MobileFilesSidebar } from "@/app/v2/(version-2)/(home)/files/_components/dashboard/sidebar";
import { VIEW_TITLE, type DashboardSearch } from "@/app/v2/(version-2)/(home)/files/_lib/views";
import { FileBreadcrumb } from "./file-path";
import { SearchBox } from "./search-box";

/**
 * The Files page header, like the mail and calendar headers: (phones) the menu, where you are (the folder path, or the
 * view: Recent, Trash…), search, and "New".
 */
export function Header() {
	const { view } = useSearch({ from: "/_protected/dashboard/$providerSlug/$accountId" }) as DashboardSearch;
	return (
		<header className="relative flex h-12 shrink-0 items-center gap-2 border-b border-border/40 bg-background px-3 md:px-4">
			<MobileFilesSidebar />
			{view ? <h1 className="min-w-0 flex-1 truncate px-1.5 text-sm font-semibold">{VIEW_TITLE[view]}</h1> : <FileBreadcrumb />}
			<SearchBox />
			<UploadButton name="New" />
		</header>
	);
}
