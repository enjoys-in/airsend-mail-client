import { pageMetadata } from "@/lib/meta/MetaTags";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Info } from "lucide-react";

export const metadata = pageMetadata("docs/files-storage");

const code = "text-sm bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded";

const CORS_JSON = `[
  {
    "AllowedOrigins": ["https://<your AirSend address>"],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]`;

export default function FilesStorageDocs() {
  return (
    <div className="space-y-10">
      <div className="space-y-3">
        <h1 className="text-3xl font-bold text-neutral-900 dark:text-neutral-100">Files storage</h1>
        <p className="text-neutral-600 dark:text-neutral-400 text-lg">
          How AirSend Files moves your files, what an S3-compatible bucket needs so uploads and downloads can go
          straight between the browser and the bucket, and how to bring your own Google Drive client and Telegram app.
          Every storage uses your organization&apos;s own keys: AirSend has no shared Google or Telegram credentials.
        </p>
      </div>

      <section id="uploads" className="space-y-4 scroll-mt-20">
        <h2 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">Large and resumable uploads</h2>
        <p className="text-neutral-600 dark:text-neutral-400">
          Files go up in chunks of a few megabytes. A dropped connection, a page refresh or a closed tab doesn&apos;t
          start the file over: AirSend continues from the last chunk the storage holds. After a refresh it asks whether
          to continue the uploads that didn&apos;t finish.
        </p>
        <ul className="list-disc space-y-1 pl-6 text-neutral-600 dark:text-neutral-400">
          <li>
            <strong>S3-compatible storage:</strong> the browser sends each part straight to the bucket with a short-lived
            signed link. The bytes don&apos;t pass through AirSend&apos;s servers.
          </li>
          <li>
            <strong>Google Drive:</strong> the browser sends the chunks straight to Google.
          </li>
          <li>
            <strong>Telegram:</strong> the chunks go through AirSend, which passes them on to your chat. A big file is
            stored as several pieces and always downloads as one file. That needs your own Telegram app (see below);
            without it a Telegram storage takes files up to 50 MB.
          </li>
        </ul>
      </section>

      <section id="google-drive" className="space-y-4 scroll-mt-20">
        <h2 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">Google Drive: your own OAuth client</h2>
        <p className="text-neutral-600 dark:text-neutral-400">
          Each organization connects Google Drive with its own Google Cloud OAuth client, the way it brings its own
          Telegram bot or S3 keys. An owner or admin sets it up once, then opens{" "}
          <span className={code}>Files → Add storage → Google Drive</span>, which shows the same steps with the two
          addresses to copy.
        </p>
        <ol className="list-decimal space-y-1 pl-6 text-neutral-600 dark:text-neutral-400">
          <li>
            In the Google Cloud console, create a project (or pick one) and enable the <strong>Google Drive API</strong>.
          </li>
          <li>
            Set up the OAuth consent screen: audience <strong>External</strong> (or Internal for a Google Workspace
            organization), only the <span className={code}>drive.file</span> scope, then <strong>publish</strong> it.
            While it is in Testing, only its test users can connect and access expires after 7 days.
          </li>
          <li>
            Create an OAuth client of type <strong>Web application</strong>. Add the <strong>authorized redirect
            URI</strong> and the <strong>authorized JavaScript origin</strong> shown on the Google Drive setup page.
          </li>
          <li>
            Paste the client&apos;s <strong>Client ID</strong> and <strong>Client secret</strong> on that page and press{" "}
            <strong>Connect Google Drive</strong>, then allow access on Google&apos;s screen.
          </li>
        </ol>
        <p className="text-neutral-600 dark:text-neutral-400">
          With <span className={code}>drive.file</span>, AirSend only sees the files it creates, all in an{" "}
          <em>AirSend Files</em> folder of the Drive. The client secret is stored encrypted and never shown again.
        </p>
        <ul className="list-disc space-y-1 pl-6 text-neutral-600 dark:text-neutral-400">
          <li>
            <strong>Secret reset in Google Cloud:</strong> the storage shows <em>Google client invalid</em>. Paste the new
            secret in <span className={code}>Edit storage → Replace client secret</span>.
          </li>
          <li>
            <strong>Another client:</strong> <span className={code}>Edit storage → Change client: reconnect</span>. It must
            be in the same Google Cloud project, or it can&apos;t see the files stored so far.
          </li>
          <li>
            <strong>Reconnect needed:</strong> the access was revoked or has expired; an owner or admin reconnects it from
            the storage list.
          </li>
        </ul>
      </section>

      <section id="telegram-app" className="space-y-4 scroll-mt-20">
        <h2 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">Telegram: Bot API or your own app</h2>
        <p className="text-neutral-600 dark:text-neutral-400">
          A Telegram storage needs a bot (from @BotFather) and the group or channel it posts to. On its own, the bot uses
          Telegram&apos;s Bot API, which takes uploads up to 50 MB and downloads up to 20 MB: the storage list shows{" "}
          <em>Bot API only (≤50 MB)</em>. For files up to 2000 MB, add your own Telegram app under{" "}
          <span className={code}>Advanced</span> when connecting it, or later in <span className={code}>Edit storage</span>:
        </p>
        <ol className="list-decimal space-y-1 pl-6 text-neutral-600 dark:text-neutral-400">
          <li>
            Open{" "}
            <a href="https://my.telegram.org/apps" target="_blank" rel="noreferrer" className="underline">
              my.telegram.org/apps
            </a>{" "}
            and sign in with any Telegram account (the code arrives in the Telegram app).
          </li>
          <li>
            Under <strong>API development tools</strong>, create an app (any title and short name, platform Other).
          </li>
          <li>
            Copy its <strong>api_id</strong> and <strong>api_hash</strong> into <span className={code}>API ID</span> and{" "}
            <span className={code}>API hash</span>. AirSend checks them by logging the bot in, and stores the hash
            encrypted.
          </li>
        </ol>
      </section>

      <section id="bucket-cors" className="space-y-4 scroll-mt-20">
        <h2 className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">Bucket CORS rules</h2>
        <p className="text-neutral-600 dark:text-neutral-400">
          Because the browser talks to the bucket directly, the bucket has to allow requests from the address you open
          AirSend at. If it doesn&apos;t, uploads stop with{" "}
          <em>&ldquo;This storage&apos;s bucket doesn&apos;t allow uploads from AirSend yet&rdquo;</em>. An admin of the
          bucket sets these rules once, in the bucket&apos;s CORS configuration (AWS S3: <span className={code}>Permissions → Cross-origin resource sharing</span>; Cloudflare R2: <span className={code}>Settings → CORS policy</span>; MinIO and others: <span className={code}>mc cors set</span> or the provider&apos;s console).
        </p>
        <Card className="border-neutral-200 dark:border-neutral-800">
          <CardContent className="pt-6 space-y-3">
            <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">CORS configuration</h3>
            <pre className="overflow-x-auto rounded-md bg-neutral-100 p-4 text-sm dark:bg-neutral-900">
              <code>{CORS_JSON}</code>
            </pre>
          </CardContent>
        </Card>
        <ul className="list-disc space-y-1 pl-6 text-neutral-600 dark:text-neutral-400">
          <li>
            <span className={code}>AllowedOrigins</span>: the exact address in your browser&apos;s address bar when
            AirSend is open, with <span className={code}>https://</span> and without a trailing slash.
          </li>
          <li>
            <span className={code}>PUT</span> is for uploads, <span className={code}>GET</span> for downloads and
            previews.
          </li>
          <li>
            <span className={code}>ExposeHeaders: ETag</span> is required: the browser reads each part&apos;s ETag to
            finish the upload.
          </li>
        </ul>
        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>Nothing else changes</AlertTitle>
          <AlertDescription>
            The signed links last a few minutes and are never stored. Who can open a file is still decided by AirSend.
          </AlertDescription>
        </Alert>
      </section>
    </div>
  );
}
