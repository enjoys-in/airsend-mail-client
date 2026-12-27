import { SITE_METADATA } from "@/lib/data";
import Link from "next/link";
import React from "react";

export const TermsLink = () => {
    return (
        <div className="space-y-2 text-[13px] font-normal">
            <div>
                <Link
                    className="font-medium text-[#0f0f10] transition-colors hover:opacity-75 dark:text-white"
                    href="https://enjoys.in"
                    aria-label="Brand"
                >
                    {SITE_METADATA.FOOTER.poweredBy}
                </Link>
            </div>
        </div>
    );
};
