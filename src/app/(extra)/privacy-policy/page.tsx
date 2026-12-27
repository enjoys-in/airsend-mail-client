import { pageMetadata } from "@/lib/meta/MetaTags";
import { LegalPageShell } from "../_components/legal-page-shell";

export const dynamic = "force-static";
export const metadata = pageMetadata("privacy");

export default function PrivacyPolicy() {
  return (
    <LegalPageShell
      eyebrow="Legal · Last updated December 27, 2026"
      title="Privacy Policy: Airsend"
      subtitle="Welcome to Airsend. This privacy policy explains how we collect, use, and protect your data when using our services."
    >
      <section>
        <h2>1. Service Overview</h2>
        <p>
          Airsend provides custom domain email hosting, Calendar (CalDAV), Contacts (CardDAV), Tasks,
          Files, Workspace chat, Airsend Meet video calls, Meeting Bot transcription, and desktop/web apps.
          Our services enable individuals and teams to communicate and collaborate securely.
        </p>
      </section>

      <section>
        <h2>2. Data Collection &amp; Usage</h2>
        <p>
          - We collect minimal account and workspace data required for authentication, email delivery, and
          service functionality (such as email addresses, display names, domains, and security credentials).
          <br />- Cookies and local device storage are used to maintain sessions and cache mailbox/settings
          metadata for faster loading. You can clear cached local data from your device at any time.
          <br />- Operational and delivery logs (such as SMTP status codes, bounces, and access events) are
          retained to maintain deliverability and security.
          <br />- Support tickets, attachments, and chat messages you submit via the in-app support widget
          are stored so our team can respond and resolve issues.
        </p>
      </section>

      <section>
        <h2>3. Files &amp; Bring-Your-Own Storage</h2>
        <p>
          Files you upload through Airsend Files are stored inside the storage provider your organization
          connects (such as an Amazon S3 or S3-compatible bucket, Google Drive via your organization&apos;s
          OAuth client, or a Telegram group/channel). Airsend keeps file metadata (names, folders, tags,
          and share settings) and stores deleted items in Trash for up to 30 days before permanent removal.
        </p>
      </section>

      <section>
        <h2>4. AI Connectors &amp; Meeting Bot</h2>
        <p>
          Optional AI assistant integrations (such as Claude, ChatGPT, Claude Code, or Cursor via MCP or
          personal API keys) only access the scopes you explicitly grant during sign-in (read-only by
          default for mail) and can be revoked at any time. When invited to a call, Meeting Bot processes
          meeting audio to produce live transcripts, summaries, and action items for the workspace.
        </p>
      </section>

      <section>
        <h2>5. Cookies &amp; Tracking</h2>
        <p>
          We do not run advertising trackers and actively strip common tracking pixels and tracking URL
          parameters from incoming emails through our privacy proxy. Essential cookies are used to keep
          you signed in and remember interface preferences (such as theme). Disabling cookies may affect
          login functionality.
        </p>
      </section>

      <section>
        <h2>6. Security &amp; Encryption</h2>
        <p>
          Airsend prioritizes security with TLS transport encryption, dual-layer encryption for stored mail
          payloads (OpenPGP and AES at rest), Argon2id key derivation, optional Passkeys and two-factor
          authentication (TOTP), and DKIM/SPF/DMARC authentication.
        </p>
      </section>

      <section>
        <h2>7. Third-Party Services</h2>
        <p>
          We do not sell or share user data with third-party advertisers. Third-party services are used only
          when required to operate core infrastructure or when explicitly connected by you or your
          organization administrator.
        </p>
      </section>

      <section>
        <h2>8. User Rights &amp; Contact</h2>
        <p>
          You can access, export, update, or request deletion of your account and stored data at any time.
          For privacy inquiries or deletion requests, contact{" "}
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
