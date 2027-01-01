import { canonicalSystemPath, SYSTEM_MAILBOX_LABELS } from "@/lib/mail/mailbox-aliases";

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function titleCase(value: string): string {
  return value
    .trim()
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/**
 * Display title for a mail folder route (without the root " | Airsend" suffix):
 * e.g. "inbox" -> "Inbox - Mail", "deleted" -> "Trash - Mail", "spam" -> "Spam - Mail".
 */
export function formatMailFolderTitle(folder: string | null | undefined): string {
  const raw = decodeSegment(String(folder ?? "")).trim();
  if (!raw) return "Inbox - Mail";
  const system = canonicalSystemPath(raw);
  const label = system ? SYSTEM_MAILBOX_LABELS[system] : titleCase(raw);
  return `${label} - Mail`;
}

/**
 * Route-level title for client-side navigations inside /v2 (without " | Airsend").
 * Returns null for /v2/tasks so Tasks' own <PageTitle> stays in control.
 */
export function resolveV2Title(pathname: string | null | undefined): string | null {
  const path = (pathname ?? "").replace(/\/+$/, "") || "/v2";

  if (path === "/v2") return "Sign in";
  if (path.startsWith("/v2/oauth/authorize")) return "Authorize App";
  if (path.startsWith("/v2/access-denied")) return "Access Denied";

  if (path === "/v2/u/mail") return "Inbox - Mail";
  if (path.startsWith("/v2/u/mail/")) {
    const folder = path.slice("/v2/u/mail/".length).split("/")[0];
    return formatMailFolderTitle(folder);
  }
  if (path.startsWith("/v2/u/compose")) return "Compose - Mail";
  if (path.startsWith("/v2/u/scheduled")) return "Scheduled - Mail";
  if (path.startsWith("/v2/u/follow-ups")) return "Follow-ups - Mail";
  if (path.startsWith("/v2/u/mail-merge")) return "Mail merge - Mail";
  if (path.startsWith("/v2/u/settings")) return "Settings";

  if (path.startsWith("/v2/calender")) return "Calendar";
  if (path.startsWith("/v2/meet")) return "Meet";

  if (path.startsWith("/v2/files")) {
    if (path.startsWith("/v2/files/shared")) return "Shared - Files";
    if (path.startsWith("/v2/files/configure")) return "Storage Settings - Files";
    if (path.startsWith("/v2/files/dashboard/settings")) return "Settings - Files";
    return "Files";
  }

  if (path.startsWith("/v2/workspace")) {
    if (path.startsWith("/v2/workspace/activity")) return "Activity - Workspace";
    if (path.startsWith("/v2/workspace/calls")) return "Calls - Workspace";
    if (path.startsWith("/v2/workspace/meetings")) return "Meetings - Workspace";
    if (path.startsWith("/v2/workspace/phone")) return "Phone - Workspace";
    if (path.startsWith("/v2/workspace/files")) return "Files - Workspace";
    if (path.startsWith("/v2/workspace/tasks")) return "Tasks - Workspace";
    if (path.startsWith("/v2/workspace/workflows")) return "Workflows - Workspace";
    if (path.startsWith("/v2/workspace/dm")) return "Direct Messages - Workspace";
    if (path.startsWith("/v2/workspace/c/")) return "Channel - Workspace";
    if (path.includes("/settings")) return "Team Settings - Workspace";
    return "Workspace";
  }

  if (path.startsWith("/v2/tasks")) return null;

  return "Mail";
}
