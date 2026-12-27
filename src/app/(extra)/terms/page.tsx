import Link from "next/link";
import { pageMetadata } from "@/lib/meta/MetaTags";
import { LegalPageShell } from "../_components/legal-page-shell";

export const dynamic = "force-static";
export const metadata = pageMetadata("terms");

export default function TermsAndConditions() {
  return (
    <LegalPageShell
      eyebrow="Legal · Last updated December 27, 2026"
      title="Terms & Conditions: Airsend"
      subtitle="Welcome to Airsend. Please read these terms and conditions carefully before using our services."
    >
      <section>
        <h2>1. Acceptance of Terms</h2>
        <p>
          By accessing or using Airsend (including the web application, desktop app, APIs, and suite
          modules), you agree to abide by these Terms and Conditions. If you do not agree, please refrain
          from using our services.
        </p>
      </section>

      <section>
        <h2>2. Use of Services</h2>
        <p>
          Airsend provides custom domain email hosting, IMAP/SMTP access, CalDAV/CardDAV calendar and
          contacts syncing, and integrated collaboration tools including Tasks, Files (including
          organization-connected S3, Google Drive, or Telegram storage), Workspace chat, Airsend Meet
          video calls, Meeting Bot transcription, desktop apps, and optional AI assistant (MCP) connectors.
          Custom domain email services require DNS verification and adherence to service guidelines.
        </p>
      </section>

      <section>
        <h2>3. Account Responsibilities &amp; Security</h2>
        <p>
          If you register for an Airsend account, you are responsible for maintaining the confidentiality of
          your passwords, API keys, app passwords, passkeys, two-factor backup codes, and any activity that
          occurs under your account. Organization administrators are responsible for managing member roles,
          shared mailbox permissions, and third-party storage credentials connected to their workspace.
        </p>
      </section>

      <section>
        <h2>4. Prohibited Activities</h2>
        <p>
          - Using Airsend for spam, unsolicited bulk mail, phishing, malware distribution, or illegal activities.
          <br />- Attempting to bypass security controls, rate limits, or access unauthorized data.
          <br />- Disrupting the service, spoofing sender identities, or engaging in harmful activities.
          <br />
          <strong>Note:</strong> Spamming, bulk mailing, mass mailing, phishing, or any unauthorized email
          activity is strictly prohibited. Violations may result in account suspension, IP bans, or permanent
          restrictions.
        </p>
      </section>

      <section>
        <h2>5. AI Connectors &amp; Third-Party Integrations</h2>
        <p>
          When you connect Airsend Mail or Calendar to third-party AI assistants (such as Claude or ChatGPT
          via MCP), external email clients, or your own storage providers, you authorize the permissions you
          select during sign-in. You may revoke connected apps and personal API keys at any time from
          Settings. Third-party services are governed by their own terms and privacy policies.
        </p>
      </section>

      <section>
        <h2>6. Billing, Cancellations &amp; Refunds</h2>
        <p>
          Paid subscriptions renew according to your selected billing cycle (monthly, quarterly, or annual)
          and may be cancelled at any time. Refund eligibility is governed by our{" "}
          <Link
            href="/refund-policy"
            className="font-medium text-[#0f0f10] underline decoration-black/25 underline-offset-4 hover:decoration-[#0f0f10] dark:text-white dark:decoration-white/30 dark:hover:decoration-white"
          >
            Refund Policy
          </Link>
          .
        </p>
      </section>

      <section>
        <h2>7. Privacy &amp; Data Handling</h2>
        <p>
          Airsend respects your privacy. Details on what data we collect, how it is protected, and your
          rights are set out in our{" "}
          <Link
            href="/privacy-policy"
            className="font-medium text-[#0f0f10] underline decoration-black/25 underline-offset-4 hover:decoration-[#0f0f10] dark:text-white dark:decoration-white/30 dark:hover:decoration-white"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </section>

      <section>
        <h2>8. Termination of Service</h2>
        <p>
          We reserve the right to suspend or terminate any account that violates these terms without prior
          notice.
        </p>
      </section>

      <section>
        <h2>9. Limitation of Liability</h2>
        <p>
          Airsend is provided &quot;as is&quot; without any warranties. We are not liable for data loss,
          service interruptions, or damages arising from the use of our service.
        </p>
      </section>

      <section>
        <h2>10. Changes to Terms</h2>
        <p>
          We may update these terms at any time. Continued use of Airsend after changes indicates acceptance
          of the revised terms. For questions, contact{" "}
          <a
            href="mailto:su@enjoys.in"
            className="font-medium text-[#0f0f10] underline decoration-black/25 underline-offset-4 hover:decoration-[#0f0f10] dark:text-white dark:decoration-white/30 dark:hover:decoration-white"
          >
            su@enjoys.in
          </a>
          .
        </p>
      </section>
    </LegalPageShell>
  );
}
