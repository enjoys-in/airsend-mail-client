import { SITE_METADATA } from "@/lib/data";
import Link from "next/link";
import React from "react";

export const FooterCopyright = () => {
    return (
        <div className="flex flex-col items-start justify-between gap-4 text-[13px] font-normal text-[#5f5d60] sm:flex-row sm:items-center dark:text-[#8d8a93]">
            <p>
                © {SITE_METADATA.FOOTER.year} {SITE_METADATA.FOOTER.copyright}
            </p>
            <div className="flex items-center gap-5">
                <Link
                    className="transition-colors hover:text-[#0f0f10] dark:hover:text-white"
                    href="/terms"
                >
                    Terms
                </Link>
                <Link
                    className="transition-colors hover:text-[#0f0f10] dark:hover:text-white"
                    href="/privacy-policy"
                >
                    Privacy
                </Link>
            </div>
        </div>
    );
};
