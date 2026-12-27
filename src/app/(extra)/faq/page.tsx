import { pageMetadata } from "@/lib/meta/MetaTags";
import { HelpCircle } from "lucide-react";
import { PixelMosaic } from "@/app/_components/landing/pixel-mosaic";

export const metadata = pageMetadata("faq");

const FAQ_ITEMS = [
  {
    q: "Can I cancel at anytime?",
    a: "Yes, you can cancel anytime no questions are asked while you cancel but we would highly appreciate if you will give us some feedback.",
  },
  {
    q: "My team has credits. How do we use them?",
    a: "Once your team signs up for a subscription plan. This is where we sit down, grab a cup of coffee and dial in the details.",
  },
  {
    q: "How does Airsend's pricing work?",
    a: "Our subscriptions are tiered. Understanding the task at hand and ironing out the wrinkles is key.",
  },
  {
    q: "How secure is Airsend?",
    a: "Protecting the data you trust to Airsend is our first priority. This part is really crucial in keeping the project in line to completion.",
  },
  {
    q: "How do I get access to a theme I purchased?",
    a: "If you lose the link for a theme you purchased, don't panic! We've got you covered. You can login to your account, tap your avatar in the upper right corner, and tap Purchases. If you didn't create a login or can't remember the information, you can use our handy Redownload page, just remember to use the same email you originally made your purchases with.",
  },
  {
    q: "Upgrade License Type",
    a: "There may be times when you need to upgrade your license from the original type you purchased and we have a solution that ensures you can apply your original purchase cost to the new license purchase.",
  },
];

export default function FaqPage() {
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

        <div className="relative z-10 mx-auto max-w-[1200px] px-4 pb-16 pt-16 sm:px-6 md:pb-20 md:pt-24 lg:px-8">
          <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-[#f4f1f2] px-3 py-1 text-[11px] font-medium text-[#5f5d60] dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-[#a2a0a6]">
            FAQ
          </span>
          <h1 className="mt-4 max-w-2xl text-4xl font-semibold leading-[1.06] tracking-[-0.04em] text-[#0f0f10] sm:text-5xl dark:text-[#f5f4f6]">
            You might be wondering...
          </h1>
        </div>
      </section>

      <section className="bg-white dark:bg-[#0d0d11]">
        <div className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 md:py-20 lg:px-8">
          <div className="max-w-3xl divide-y divide-black/[0.08] border-y border-black/[0.08] dark:divide-white/[0.08] dark:border-white/[0.08]">
            {FAQ_ITEMS.map((item) => (
              <div key={item.q} className="flex gap-4 py-7">
                <HelpCircle
                  className="mt-0.5 size-5 shrink-0 text-[#827e85] dark:text-[#78757f]"
                  strokeWidth={1.65}
                />
                <div className="min-w-0">
                  <h2 className="text-base font-semibold tracking-[-0.015em] text-[#0f0f10] md:text-lg dark:text-white">
                    {item.q}
                  </h2>
                  <p className="mt-2 text-[15px] font-normal leading-7 text-[#5f5d60] dark:text-[#a2a0a6]">
                    {item.a}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
