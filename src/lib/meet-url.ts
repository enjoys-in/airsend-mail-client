// ============================================================================
// AirSend Meet URLs: the meeting API server (MEET_API_URL) and the meet web app
// (MEET_URL), both read from the runtime config the root layout injects.
// ============================================================================

import { toast } from "sonner";

function runtimeValue(key: "MEET_API_URL" | "MEET_URL"): string {
  if (typeof window === "undefined") return "";
  return ((window as { __RUNTIME_CONFIG__?: Record<string, string> }).__RUNTIME_CONFIG__?.[key] || "").trim();
}

function isLocalPage(): boolean {
  return typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
}

/** Trims trailing slashes and, on an https page, upgrades http:// and // so the browser does not block it. */
function normalize(url: string): string {
  let out = url.trim().replace(/\/+$/, "");
  if (typeof window !== "undefined" && window.location.protocol === "https:") {
    if (out.startsWith("http://")) out = out.replace(/^http:\/\//, "https://");
    else if (out.startsWith("//")) out = `https:${out}`;
  }
  return out;
}

/** The meeting API server (../meeting). Local dev: port 8085. */
export function getMeetApiUrl(): string {
  const configured = runtimeValue("MEET_API_URL");
  if (!configured && isLocalPage()) return "http://localhost:8085";
  return normalize(configured || process.env.MEET_API_URL || "http://localhost:8085");
}

/** The meet web app that hosts /meet/<code>. Local dev: the Vite dev server on port 5173. */
export function getMeetBaseUrl(): string {
  const configured = runtimeValue("MEET_URL");
  if (configured) return normalize(configured);
  if (isLocalPage()) return "http://localhost:5173";
  return normalize(process.env.MEET_URL || "https://meet.airsend.in");
}

/** Room codes the meeting server accepts: letters and digits in groups joined by single hyphens, 3-64 long. */
const ROOM_CODE_RE = /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isMeetRoomCode(code: string): boolean {
  return code.length >= 3 && code.length <= 64 && ROOM_CODE_RE.test(code);
}

/** Workspace calls are identified by UUIDs and run inside the app; every other room code is a meet room. */
export function isWorkspaceCallId(code: string): boolean {
  return UUID_RE.test(code.trim());
}

/**
 * The room code in a meet link, in-app call path or bare code. Returns "" when the input holds no code the
 * meeting server would accept.
 */
export function parseMeetInput(input: string): string {
  const clean = input.trim();
  if (!clean) return "";
  // https://meet.airsend.in/meet/{id}, http://localhost:5173/meet/{id}, /v2/workspace/calls/{id}
  const routeMatch = clean.match(
    /(?:https?:\/\/)?(?:(?:[a-z0-9-]+\.)*meet\.airsend\.in|(?:localhost|127\.0\.0\.1)(?::\d+)?|airsend\.in)\/(?:v2\/workspace\/calls|meet)\/([^/?#\s]+)/i,
  );
  if (routeMatch?.[1]) return isMeetRoomCode(routeMatch[1]) ? routeMatch[1] : "";
  // Legacy https://meet.airsend.in/{id} without /meet/
  const legacyMatch = clean.match(/(?:https?:\/\/)?(?:(?:[a-z0-9-]+\.)*meet\.airsend\.in|(?:localhost|127\.0\.0\.1)(?::\d+)?)\/([^/?#\s]+)/i);
  if (legacyMatch?.[1] && legacyMatch[1].toLowerCase() !== "meet") {
    return isMeetRoomCode(legacyMatch[1]) ? legacyMatch[1] : "";
  }
  const bare = clean.replace(/^\/?(?:v2\/workspace\/calls|meet)\//i, "").replace(/^\/+|\/+$/g, "");
  return isMeetRoomCode(bare) ? bare : "";
}

export function formatMeetUrl(code: string): string {
  const id = parseMeetInput(code);
  const baseUrl = getMeetBaseUrl();
  return id ? `${baseUrl}/meet/${id}` : baseUrl;
}

/**
 * Opens a meeting by code or link: workspace calls (UUIDs) stay in the app, meet rooms open on the meet site in
 * a new tab. Returns false when the input holds no valid code.
 */
export function openMeeting(codeOrLink: string, navigate: (path: string) => void): boolean {
  const id = parseMeetInput(codeOrLink);
  if (!id) return false;
  if (isWorkspaceCallId(id)) {
    navigate(`/v2/workspace/calls/${id}`);
    return true;
  }
  const url = formatMeetUrl(id);
  const win = window.open(url, "_blank");
  if (win) {
    win.opener = null;
  } else {
    toast.info("Your browser blocked the meeting tab", {
      action: { label: "Open meeting", onClick: () => window.open(url, "_blank", "noopener,noreferrer") },
    });
  }
  return true;
}

/** What to tell the user when creating a meeting failed: a sign-in prompt on 401, else the error. */
export function meetingErrorMessage(err: unknown): string {
  if ((err as { status?: number } | null)?.status === 401) return "Sign in to AirSend again to create a meeting";
  return err instanceof Error && err.message ? err.message : "Could not create the meeting";
}
