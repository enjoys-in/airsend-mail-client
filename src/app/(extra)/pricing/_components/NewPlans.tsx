'use client';
import { useState } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Sparkles, CheckCircle2, ArrowRight, ShieldCheck } from 'lucide-react';
import { PixelMosaic } from '@/app/_components/landing/pixel-mosaic';
import { BILLING_TERMS, CARD_PLANS, formatInr, planLimits, priceFor } from './plans';

export default function PricingPage() {
  const [frequency, setFrequency] = useState(BILLING_TERMS[0]);

  return (
    <section className="relative overflow-hidden border-b border-black/[0.06] bg-[#fafafa] dark:border-white/[0.06] dark:bg-[#0a0a0c]">
      <div
        aria-hidden="true"
        className="landing-grid-bg landing-grid-mask-hero pointer-events-none absolute inset-0"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-40 opacity-40"
      >
        <PixelMosaic variant="top" className="h-full w-full px-1" />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#fafafa] dark:to-[#0a0a0c]" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-[1200px] px-4 py-16 sm:px-6 md:py-24 lg:px-8">
        {/* Top Header */}
        <div className="mx-auto mb-12 max-w-3xl text-center sm:mb-16">
          <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-[#f4f1f2] px-3 py-1 text-[11px] font-medium text-[#3d3a40] dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-[#d4d2d8]">
            <Sparkles className="size-3.5 text-[#6d55c7] dark:text-[#9580ff]" />
            <span>Transparent Pricing • No Per-Seat Fees</span>
          </div>

          <h1 className="mt-5 text-4xl font-semibold leading-[1.04] tracking-[-0.045em] text-[#0f0f10] sm:text-5xl lg:text-[62px] dark:text-[#f5f4f6]">
            Simple, Predictable Plans for Every Team
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-[15px] font-normal leading-relaxed text-[#5f5d60] sm:text-base dark:text-[#a2a0a6]">
            From solo creators to fast-scaling engineering teams. Webmail, Tasks, Files, Workspace and Airsend Meet in one plan, priced per organization instead of per user.
          </p>

          {/* Frequency Toggle */}
          <div className="mt-8 inline-flex items-center rounded-full border border-black/[0.08] bg-white p-1 shadow-sm dark:border-white/[0.1] dark:bg-[#131318]">
            {BILLING_TERMS.map((option) => {
              const isSelected = frequency.id === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setFrequency(option)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium transition-all sm:px-4 sm:text-[13px]',
                    isSelected
                      ? 'bg-[#0f0f10] text-white dark:bg-[#f5f4f6] dark:text-[#0a0a0c]'
                      : 'text-[#5f5d60] hover:text-[#0f0f10] dark:text-[#a2a0a6] dark:hover:text-white'
                  )}
                >
                  <span>{option.label}</span>
                  {option.discount > 0 && (
                    <span
                      className={cn(
                        'whitespace-nowrap rounded-full px-1.5 py-px text-[10px] font-medium',
                        isSelected
                          ? 'bg-white/20 text-white dark:bg-black/15 dark:text-[#0a0a0c]'
                          : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                      )}
                    >
                      Save {Math.round(option.discount * 100)}%
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Pricing Cards Grid */}
        <div className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-2 lg:grid-cols-4">
          {CARD_PLANS.map((tier) => {
            const { price, was } = priceFor(tier, frequency.id);
            const isFree = tier.monthly === 0;
            const isFeatured = tier.id === 'startup';

            return (
              <div
                key={tier.id}
                className={cn(
                  'relative flex flex-col justify-between rounded-3xl border p-6 transition-all duration-200',
                  isFeatured
                    ? 'ld-shadow-elevated border-black/[0.15] bg-[#0f0f10] text-[#f5f4f6] dark:border-white/[0.22] dark:bg-[#161620]'
                    : 'border-black/[0.08] bg-white text-[#0f0f10] hover:border-black/[0.16] dark:border-white/[0.09] dark:bg-[#111117] dark:text-[#f5f4f6] dark:hover:border-white/[0.18]'
                )}
              >
                {tier.tag && (
                  <div className="mb-3">
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em]',
                        isFeatured
                          ? 'border-white/20 bg-white/10 text-white'
                          : 'border-black/[0.08] bg-[#f4f1f2] text-[#5f5d60] dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#d4d2d8]'
                      )}
                    >
                      {tier.tag}
                    </span>
                  </div>
                )}

                <div className="flex-1">
                  <h3
                    className={cn(
                      'text-xl font-semibold tracking-[-0.025em]',
                      isFeatured ? 'text-white' : 'text-[#0f0f10] dark:text-white'
                    )}
                  >
                    {tier.name}
                  </h3>

                  <p
                    className={cn(
                      'mt-1.5 min-h-[38px] text-[13px] font-normal leading-relaxed',
                      isFeatured ? 'text-[#b2b0b8]' : 'text-[#5f5d60] dark:text-[#9c9aa2]'
                    )}
                  >
                    {tier.description}
                  </p>

                  {/* Price */}
                  <div
                    className={cn(
                      'my-5 border-t pt-4',
                      isFeatured ? 'border-white/10' : 'border-black/[0.07] dark:border-white/[0.08]'
                    )}
                  >
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span
                        className={cn(
                          'text-3xl font-semibold tracking-[-0.04em] sm:text-4xl',
                          isFeatured ? 'text-white' : 'text-[#0f0f10] dark:text-white'
                        )}
                      >
                        {formatInr(price)}
                      </span>
                      {was !== null && (
                        <span
                          className={cn(
                            'text-xs line-through',
                            isFeatured ? 'text-[#8e8b95]' : 'text-[#827e85]'
                          )}
                        >
                          {formatInr(was)}
                        </span>
                      )}
                      <span
                        className={cn(
                          'text-xs font-normal',
                          isFeatured ? 'text-[#b2b0b8]' : 'text-[#5f5d60] dark:text-[#9c9aa2]'
                        )}
                      >
                        {isFree ? 'forever' : frequency.suffix}
                      </span>
                    </div>
                    <span
                      className={cn(
                        'mt-1 block text-[11px]',
                        isFeatured ? 'text-[#8e8b95]' : 'text-[#827e85]'
                      )}
                    >
                      {isFree ? 'No credit card required' : `Billed ${frequency.label.toLowerCase()} in INR`}
                    </span>
                  </div>

                  {/* CTA Button */}
                  <Link
                    href="/h-panel"
                    className={cn(
                      'inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full text-[13px] font-medium transition-colors',
                      isFeatured
                        ? 'bg-white text-[#0f0f10] hover:bg-[#f0eef0]'
                        : 'bg-[#0f0f10] text-white hover:bg-[#26262a] dark:bg-[#f5f4f6] dark:text-[#0a0a0c] dark:hover:bg-white'
                    )}
                  >
                    <span>{tier.cta}</span>
                    <ArrowRight className="size-3.5" />
                  </Link>

                  {/* Feature Checklist */}
                  <div
                    className={cn(
                      'mt-6 space-y-2.5 border-t pt-5',
                      isFeatured ? 'border-white/10' : 'border-black/[0.07] dark:border-white/[0.08]'
                    )}
                  >
                    <span
                      className={cn(
                        'mb-2 block text-[10px] font-semibold uppercase tracking-[0.08em]',
                        isFeatured ? 'text-[#8e8b95]' : 'text-[#827e85]'
                      )}
                    >
                      Included in {tier.name}
                    </span>
                    {[...planLimits(tier), ...tier.extras].map((feature) => (
                        <div
                          key={feature}
                          className={cn(
                            'flex items-start gap-2 text-xs font-normal leading-relaxed',
                            isFeatured ? 'text-[#d4d2da]' : 'text-[#3d3a40] dark:text-[#c7c5cc]'
                          )}
                        >
                          <CheckCircle2
                            className={cn(
                              'mt-0.5 size-3.5 shrink-0',
                              isFeatured
                                ? 'text-emerald-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            )}
                          />
                          <span>{feature}</span>
                        </div>
                    ))}
                  </div>
                </div>

                <div
                  className={cn(
                    'mt-6 flex items-center justify-between border-t pt-4 text-[11px]',
                    isFeatured
                      ? 'border-white/10 text-[#9c9aa2]'
                      : 'border-black/[0.06] text-[#827e85] dark:border-white/[0.07]'
                  )}
                >
                  <span className="flex items-center gap-1">
                    <ShieldCheck className="size-3 text-emerald-500" />
                    <span>No hidden fees</span>
                  </span>
                  <span>Cancel anytime</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
