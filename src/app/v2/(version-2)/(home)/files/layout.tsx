"use client";

import type { ReactNode } from "react";
import { useTheme } from "next-themes";
import { Toaster } from "sonner";
import { ReactQueryProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/query-provider";
import { AccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import { UserInfoProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/user-info-provider";
import { DefaultAccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/default-account-provider";
import { FilesAccessGate } from "@/app/v2/(version-2)/(home)/files/_components/files-access-gate";
import { useUploadsRefreshFiles } from "@/app/v2/(version-2)/(home)/files/_hooks/useFileOperations";
import { geistMono, geistSans, manrope } from "@/app/v2/(version-2)/(home)/files/_utils/fonts";

// Fills the space below the AirSend header (3.5rem on mobile, 3rem from md up, same as the calendar page) so the page
// never overflows the host's scroll area.
const FRAME_HEIGHT = "h-[calc(100svh-3.5rem)] md:h-[calc(100svh-3rem)]";

/** Inside the Files query client: folder lists refresh when an upload into them finishes. */
function UploadsRefresh() {
	useUploadsRefreshFiles();
	return null;
}

/**
 * /v2/files: one query client, one access check and the storage providers for every Files page. This layout stays mounted
 * while moving between Files pages, so lists, the session and running uploads carry over. Styled by the app's own
 * stylesheet and shared components (@/components/ui); no nested theme provider (the host's next-themes owns <html>).
 */
export default function FilesLayout({ children }: { children: ReactNode }) {
	const { resolvedTheme } = useTheme();
	return (
		<div className={`flex ${FRAME_HEIGHT} w-full flex-col overflow-y-auto overflow-x-hidden bg-background`}>
			<ReactQueryProvider>
				<UploadsRefresh />
				<div
					className={`bg-background text-foreground relative h-full ${geistSans.variable} ${geistMono.variable} ${manrope.variable}`}
				>
					<FilesAccessGate>
						<AccountProvider>
							<UserInfoProvider>
								<DefaultAccountProvider>{children}</DefaultAccountProvider>
							</UserInfoProvider>
						</AccountProvider>
					</FilesAccessGate>
					<Toaster position="bottom-right" richColors theme={resolvedTheme === "light" ? "light" : "dark"} />
				</div>
			</ReactQueryProvider>
		</div>
	);
}
