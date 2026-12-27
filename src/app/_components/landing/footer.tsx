import Link from "next/link";
import { FOOTER_LINKS } from "@/lib/data";
import { FooterCopyright } from "./footer-copyright";
import { TermsLink } from "./term-link";
import { PixelMosaic } from "./pixel-mosaic";
import { AirsendLogo } from "./airsend-logo";

export const Footer = () => {
    return (
        <footer className="relative overflow-hidden border-t border-black/[0.07] bg-[#fafafa] text-[#0f0f10] dark:border-white/[0.07] dark:bg-[#0a0a0c] dark:text-[#f5f4f6]">
            <div className="relative z-10 mx-auto max-w-[1200px] px-4 pb-8 pt-14 sm:px-6 lg:px-8">
                <div className="grid grid-cols-2 gap-10 md:grid-cols-4 lg:grid-cols-6">
                    <div className="col-span-2 lg:col-span-2">
                        <Link href="/" aria-label="Airsend home" className="group/logo inline-flex items-center">
                            <AirsendLogo size="lg" />
                        </Link>
                        <div className="mt-4">
                            <TermsLink />
                        </div>
                    </div>

                    {FOOTER_LINKS.map((item) => (
                        <div key={item.title}>
                            <h4 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#827e85] dark:text-[#7a7780]">
                                {item.title}
                            </h4>
                            <ul className="mt-4 space-y-2.5 text-[13px] font-normal">
                                {item.links.map((link) => (
                                    <li key={link.name} className="flex items-center gap-2">
                                        <Link
                                            className="text-[#5f5d60] transition-colors hover:text-[#0f0f10] dark:text-[#a2a0a6] dark:hover:text-white"
                                            href={link.href}
                                        >
                                            {link.name}
                                        </Link>
                                        {link?.badge && (
                                            <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-[#f4f1f2] px-2 py-0.5 text-[10px] font-medium text-[#5f5d60] dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#d4d2d8]">
                                                {link.badge}
                                            </span>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </div>

                <div className="mt-12 border-t border-black/[0.07] pt-6 dark:border-white/[0.07]">
                    <FooterCopyright />
                </div>
            </div>

            {/* Signature Upstream pastel/twilight pixel-mosaic edge */}
            <div className="relative h-28 w-full overflow-hidden">
                <div
                    className="pointer-events-none absolute inset-x-0 top-0 z-10 h-16 bg-gradient-to-b from-[#fafafa] to-transparent dark:from-[#0a0a0c]"
                    aria-hidden="true"
                />
                <PixelMosaic variant="footer" className="h-full w-full px-1 pb-1" />
            </div>
        </footer>
    );
};
