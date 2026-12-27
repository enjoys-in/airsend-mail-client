import Link from "next/link";
import { pageMetadata } from "@/lib/meta/MetaTags";
import { LegalPageShell } from "../_components/legal-page-shell";

export const dynamic = "force-static";
export const metadata = pageMetadata("refundPolicy");

export default function RefundPolicy() {
  return (
    <LegalPageShell
      eyebrow="Legal · Last updated December 27, 2026"
      title="Refund Policy: Airsend"
      subtitle="Clear rules on cancellations, billing cycles, and our 14-day refund policy for paid Airsend subscriptions."
    >
      <section>
        <h2>1. 14-Day Money-Back Guarantee</h2>
        <p>
          Paid Airsend subscriptions (including Startup, Scaler, Professional, and Teams plans) include a{" "}
          <strong>14-day money-back satisfaction guarantee</strong> from the date of your initial paid charge.
          If Airsend is not the right fit, contact us within 14 days for a full refund.
        </p>
      </section>

      <section>
        <h2>2. Cancellations</h2>
        <p>
          You may cancel your subscription at any time from your billing settings, with no lock-in or
          cancellation fees. When you cancel, your plan remains active until the end of the current
          billing period, and you will not be charged again on the next renewal date.
        </p>
      </section>

      <section>
        <h2>3. Renewals &amp; Billing Cycles</h2>
        <p>
          Subscriptions billed monthly, quarterly, or annually renew automatically unless cancelled prior
          to the renewal date. Renewal charges outside the initial 14-day window are generally non-refundable
          for the elapsed portion of the billing period, except where required by applicable law or approved
          under billing-error review.
        </p>
      </section>

      <section>
        <h2>4. Plan Upgrades &amp; Downgrades</h2>
        <p>
          When upgrading between tiers, your new limits and suite features take effect immediately, and any
          unused credit is applied toward the upgraded plan where supported. Downgrades take effect at the
          start of your next billing cycle.
        </p>
      </section>

      <section>
        <h2>5. Non-Refundable Situations</h2>
        <p>
          - Accounts suspended or terminated for violating our{" "}
          <Link
            href="/terms"
            className="font-medium text-[#0f0f10] underline decoration-black/25 underline-offset-4 hover:decoration-[#0f0f10] dark:text-white dark:decoration-white/30 dark:hover:decoration-white"
          >
            Terms &amp; Conditions
          </Link>{" "}
          (including spam, phishing, bulk abuse, or unauthorized activity).
          <br />- Custom enterprise setups, dedicated IP provisioning, or third-party infrastructure fees
          after work or provisioning has begun, unless agreed otherwise in writing.
          <br />- Applicable taxes or payment-processor fees that cannot be reclaimed from the provider.
        </p>
      </section>

      <section>
        <h2>6. How to Request a Refund</h2>
        <p>
          Email{" "}
          <a
            href="mailto:su@enjoys.in"
            className="font-medium text-[#0f0f10] underline decoration-black/25 underline-offset-4 hover:decoration-[#0f0f10] dark:text-white dark:decoration-white/30 dark:hover:decoration-white"
          >
            su@enjoys.in
          </a>{" "}
          (or reach us through the in-app support chat) with your account email, invoice or transaction
          reference, and a brief note describing your request. Approved refunds are issued back to the
          original payment method; settlement time depends on your bank or payment provider.
        </p>
      </section>
    </LegalPageShell>
  );
}
