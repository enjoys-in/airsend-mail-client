import React from "react";
import { Check } from "lucide-react";

type Feature = {
  title: string;
  subFeatures?: string[];
};

type FeatureCategory = {
  category: string;
  features: Feature[];
};

type Props = {
  data: FeatureCategory[];
};

const FeaturesList: React.FC<Props> = ({ data }) => {
  return (
    <section className="bg-[#fafafa] px-4 py-12 text-[#0f0f10] sm:px-6 lg:px-8 dark:bg-[#0a0a0c] dark:text-[#f5f4f6]">
      <div className="mx-auto max-w-[1200px] space-y-10">
        {data.map((section) => (
          <div
            key={section.category}
            className="rounded-3xl border border-black/[0.08] bg-white p-6 sm:p-8 dark:border-white/[0.09] dark:bg-[#111117]"
          >
            <h2 className="mb-5 text-2xl font-semibold tracking-[-0.03em] text-[#0f0f10] dark:text-white">
              {section.category}
            </h2>
            <ul className="space-y-4">
              {section.features.map((feature) => (
                <li key={feature.title}>
                  <div className="flex items-start gap-2.5 text-[15px] font-medium text-[#2c2a2f] dark:text-[#e2e0e6]">
                    <Check className="mt-1 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>{feature.title}</span>
                  </div>
                  {feature.subFeatures && (
                    <ul className="ml-6 mt-1.5 list-disc space-y-1 text-sm font-normal text-[#5f5d60] dark:text-[#a2a0a6]">
                      {feature.subFeatures.map((sub) => (
                        <li key={sub}>{sub}</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
};

export default FeaturesList;
