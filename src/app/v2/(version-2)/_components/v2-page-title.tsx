"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { SiteConfig } from "@/constants/site";
import { resolveV2Title } from "../../_lib/v2-titles";

/** Keeps document.title in sync across client-side navigations inside /v2. */
export function V2PageTitle({ denied = false }: { denied?: boolean }) {
  const pathname = usePathname();

  useEffect(() => {
    const title = denied ? "Access Denied" : resolveV2Title(pathname);
    if (!title) return;
    document.title = `${title} | ${SiteConfig.name}`;
  }, [pathname, denied]);

  return null;
}
