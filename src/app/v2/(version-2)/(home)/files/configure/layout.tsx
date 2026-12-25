"use client";

import type { ReactNode } from "react";
import { ConfigureShell } from "@/app/v2/(version-2)/(home)/files/_components/configure/configure-shell";

// /v2/files/configure/*: where the organization's storage is set up. The default-account provider (in the Files layout) is
// there for the hooks that read it (removing a storage account), but it only redirects from exactly /dashboard, so an owner
// or admin stays on this page.
export default function ConfigureLayout({ children }: { children: ReactNode }) {
	return <ConfigureShell>{children}</ConfigureShell>;
}
