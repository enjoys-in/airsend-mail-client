import { Suspense } from "react";
import { pageMetadata } from "@/lib/meta/MetaTags";
import {
  DocsCallout,
  DocsPageHeader,
  DocsPageShell,
  DocsPager,
  type DocsTocItem,
} from "../_components/docs-kit";
import ApiPlayground from "./_components/api-playground";

export const dynamic = "force-static";
export const metadata = pageMetadata("docs/getting-started");

const TOC: DocsTocItem[] = [
  { id: "authorization", label: "Authorization" },
  { id: "get-mails", label: "Get Mails" },
  { id: "query-parameters", label: "Query Parameters" },
  { id: "realtime-sockets", label: "Realtime Sockets" },
  { id: "send-mail", label: "Send Mail" },
];

export default function ApiDocs() {
  return (
    <DocsPageShell toc={TOC}>
      <DocsPageHeader
        section="Getting Started"
        title="Authorization"
        badge="Beta"
      />

      <DocsCallout variant="warning" title="Warning">
        <ul className="list-disc space-y-1 pl-4">
          <li>At some point the API may fail.</li>
          <li>
            Rate Limit may apply (for{" "}
            <code className="rounded border border-black/[0.08] bg-black/[0.04] px-1 py-px font-mono text-[12px] dark:border-white/[0.1] dark:bg-white/[0.07]">
              Get Mails
            </code>
            , its 10/minute, for{" "}
            <code className="rounded border border-black/[0.08] bg-black/[0.04] px-1 py-px font-mono text-[12px] dark:border-white/[0.1] dark:bg-white/[0.07]">
              Sending Mails
            </code>
            , its 3/minute)
          </li>
          <li>Use Socket for Realtime Updates/Receiving Mails</li>
          <li>This feature is in beta and may not be stable. Use at your own risk.</li>
          <li>To prevent further damage, do not share your API credentials with anyone.</li>
        </ul>
      </DocsCallout>

      {/* Interactive API playground — client component island */}
      <Suspense
        fallback={
          <div className="space-y-4 animate-pulse">
            <div className="h-10 w-full rounded-xl bg-black/[0.06] dark:bg-white/[0.06]" />
            <div className="h-48 w-full rounded-2xl bg-black/[0.06] dark:bg-white/[0.06]" />
            <div className="h-48 w-full rounded-2xl bg-black/[0.06] dark:bg-white/[0.06]" />
          </div>
        }
      >
        <ApiPlayground />
      </Suspense>

      <DocsPager
        prev={{ label: "Overview", href: "/docs" }}
        next={{ label: "Account & Workspace", href: "/docs/account" }}
      />
    </DocsPageShell>
  );
}
