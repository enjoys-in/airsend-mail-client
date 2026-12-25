import type { ReactNode } from "react";
import {
	AppSidebar,
	MobileFilesSidebar,
	PageStorageProvider,
} from "@/app/v2/(version-2)/(home)/files/_components/dashboard/sidebar";

/**
 * Frame of the Files pages that are not a folder (Settings, Storage, Add storage): the same Files sidebar as the drive
 * (in the AirSend panel, or the sheet on phones), and a page header like the mail settings pages (icon tile, title,
 * description, an optional badge on the right) over a centred column of up to 56rem.
 */
export function FilesPageFrame({
	icon,
	title,
	description,
	badge,
	children,
}: {
	icon: ReactNode;
	title: string;
	description?: ReactNode;
	badge?: ReactNode;
	children: ReactNode;
}) {
	return (
		<PageStorageProvider>
			<div className="flex h-full min-h-0 w-full">
				<AppSidebar />
				<main className="min-w-0 flex-1 overflow-y-auto bg-background">
					<div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-4 sm:px-6 sm:py-6">
						<header className="flex items-center gap-3 border-b border-border/50 pb-4">
							<MobileFilesSidebar />
							<span className="hidden size-8 shrink-0 items-center justify-center rounded-xl bg-muted/70 text-muted-foreground sm:flex [&_svg]:size-4">
								{icon}
							</span>
							<div className="min-w-0 flex-1">
								<h1 className="truncate text-xl font-semibold tracking-tight text-foreground">{title}</h1>
								{description && <p className="truncate text-sm text-muted-foreground">{description}</p>}
							</div>
							{badge && <div className="shrink-0">{badge}</div>}
						</header>
						{children}
					</div>
				</main>
			</div>
		</PageStorageProvider>
	);
}
