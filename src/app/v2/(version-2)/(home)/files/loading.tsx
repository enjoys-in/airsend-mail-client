"use client";

import { useEffect } from "react";
import { FilesSpinner } from "@/app/v2/(version-2)/(home)/files/_components/files-spinner";
import { setFilesSidebarReady } from "@/app/v2/(version-2)/(home)/files/_lib/sidebar-slot";

/** While a Files page loads: the spinner, and the AirSend sidebar panel shows its skeleton instead of going blank. */
export default function FilesLoading() {
	useEffect(() => {
		setFilesSidebarReady(false);
		return () => setFilesSidebarReady(true);
	}, []);
	return <FilesSpinner />;
}
