import { PixelMosaic } from "@/app/_components/landing/pixel-mosaic";

interface LegalPageShellProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

/**
 * Editorial legal & policy document shell matching the Upstream × Cadence design system.
 * Used by Terms and Privacy Policy pages (proper light & dark mode).
 */
export function LegalPageShell({
  eyebrow,
  title,
  subtitle,
  children,
}: LegalPageShellProps) {
  return (
    <div className="bg-[#fafafa] text-[#0f0f10] dark:bg-[#0a0a0c] dark:text-[#f5f4f6]">
      <section className="relative overflow-hidden border-b border-black/[0.06] dark:border-white/[0.06]">
        <div
          aria-hidden="true"
          className="landing-grid-bg landing-grid-mask-hero pointer-events-none absolute inset-0"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-32 opacity-40"
        >
          <PixelMosaic variant="top" className="h-full w-full px-1" />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#fafafa] dark:to-[#0a0a0c]" />
        </div>

        <div className="relative z-10 mx-auto max-w-3xl px-4 pb-16 pt-16 sm:px-6 md:pb-20 md:pt-24">
          <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-[#f4f1f2] px-3 py-1 text-[11px] font-medium text-[#5f5d60] dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-[#a2a0a6]">
            {eyebrow}
          </span>
          <h1 className="mt-4 text-4xl font-semibold leading-[1.06] tracking-[-0.04em] text-[#0f0f10] sm:text-5xl dark:text-[#f5f4f6]">
            {title}
          </h1>
          <p className="mt-4 max-w-2xl text-base font-normal leading-relaxed text-[#5f5d60] dark:text-[#a2a0a6]">
            {subtitle}
          </p>
        </div>
      </section>

      <section className="bg-white dark:bg-[#0d0d11]">
        <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 md:py-20">
          <div className="space-y-8 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:tracking-[-0.025em] [&_h2]:text-[#0f0f10] dark:[&_h2]:text-[#f5f4f6] [&_p]:mt-2.5 [&_p]:text-[15px] [&_p]:font-normal [&_p]:leading-7 [&_p]:text-[#5f5d60] dark:[&_p]:text-[#a2a0a6] [&_strong]:font-semibold [&_strong]:text-[#0f0f10] dark:[&_strong]:text-white">
            {children}
          </div>
        </div>
      </section>
    </div>
  );
}
