"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";

// Fills the space below the AirSend header (3.5rem on mobile, 3rem from md up, same as the calendar page) so the page
// never overflows the host's scroll area.
const FRAME_HEIGHT = "h-[calc(100svh-3.5rem)] md:h-[calc(100svh-3rem)]";

// The Files app is a client-only TanStack Router SPA (it reads `window` while the router is created), so it is loaded
// without SSR. TanStack Router owns every URL below /v2/files (see `_lib/base-path.ts`), hence the optional catch-all.
// It is styled by the app's own stylesheet and shared components (@/components/ui), like mail and calendar; its popups
// portal to <body> like theirs.
const NimbusApp = dynamic(() => import("@/app/v2/(version-2)/(home)/files/_lib/nimbus-app"), {
	ssr: false,
	loading: () => (
		<div className={`flex ${FRAME_HEIGHT} w-full items-center justify-center`}>
			<Loader2 className="size-6 animate-spin text-muted-foreground" />
		</div>
	),
});

export default function FilesPage() {
	return (
		<div className={`flex ${FRAME_HEIGHT} w-full flex-col overflow-y-auto overflow-x-hidden bg-background`}>
			<NimbusApp />
		</div>
	);
}
