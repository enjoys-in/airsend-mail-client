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
          How AirSend Files moves your files, and what an S3-compatible bucket needs so uploads and downloads can go
          straight between the browser and the bucket.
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
            stored as several pieces and always downloads as one file.
          </li>
        </ul>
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
