import Image from "next/image";
import { pageMetadata } from "@/lib/meta/MetaTags";
import { ABOUT_US } from "@/lib/data";
import { ListCard } from "./_components/our-vision";
import { PixelMosaic } from "@/app/_components/landing/pixel-mosaic";

export const metadata = pageMetadata("about");

export default function AboutUs() {
  return (
    <div className="bg-[#fafafa] text-[#0f0f10] dark:bg-[#0a0a0c] dark:text-[#f5f4f6]">
      <section className="relative overflow-hidden border-b border-black/[0.06] dark:border-white/[0.06]">
        <div
          aria-hidden="true"
          className="landing-grid-bg landing-grid-mask-hero pointer-events-none absolute inset-0"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-36 opacity-40"
        >
          <PixelMosaic variant="top" className="h-full w-full px-1" />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#fafafa] dark:to-[#0a0a0c]" />
        </div>

        <div className="relative z-10 mx-auto max-w-[1000px] px-4 pb-16 pt-16 text-center sm:px-6 md:pb-24 md:pt-24">
          <div className="mb-8 flex justify-center">
            <Image
              src="/airsend-logo-light.png"
              alt="Airsend"
              width={1013}
              height={365}
              priority
              className="block h-auto w-full max-w-[320px] sm:max-w-[420px] md:max-w-[480px] dark:hidden"
            />
            <Image
              src="/airsend-logo-black.png"
              alt="Airsend"
              width={1013}
              height={365}
              priority
              className="hidden h-auto w-full max-w-[320px] sm:max-w-[420px] md:max-w-[480px] dark:block"
            />
          </div>
          <h1 className="text-4xl font-semibold leading-[1.05] tracking-[-0.045em] text-[#0f0f10] sm:text-5xl lg:text-6xl dark:text-[#f5f4f6]">
            About AirSend
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base font-normal leading-relaxed text-[#5f5d60] sm:text-lg dark:text-[#a2a0a6]">
            Welcome to Airsend – a modern, reliable, and secure email delivery service designed to simplify your communication needs.
          </p>
        </div>
      </section>

      <section className="bg-white dark:bg-[#0d0d11]">
        <div className="mx-auto max-w-3xl space-y-12 px-4 py-16 sm:px-6 md:py-24">
          {ABOUT_US.map((item) => (
            <ListCard
              heading={item.heading}
              item={item?.items}
              subheading={item.subheading}
              key={item.heading}
            />
          ))}

          <div className="rounded-3xl border border-black/[0.08] bg-[#fafafa] p-7 dark:border-white/[0.09] dark:bg-[#111117]">
            <h2 className="text-xl font-semibold tracking-[-0.025em] text-[#0f0f10] dark:text-white">
              Contact Us
            </h2>
            <p className="mt-2 text-[15px] font-normal text-[#5f5d60] dark:text-[#a2a0a6]">
              For any inquiries or collaboration opportunities, please reach out to us at{" "}
              <a
                href="mailto:mullayam06@outlook.com"
                className="font-medium text-[#0f0f10] underline decoration-black/25 underline-offset-4 hover:decoration-[#0f0f10] dark:text-white dark:decoration-white/30 dark:hover:decoration-white"
              >
                mullayam06@outlook.com
              </a>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
