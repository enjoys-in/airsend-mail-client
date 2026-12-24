// ============================================================================
// AirSend Meeting Link Generator
// Creates meeting rooms on the meeting API server (MEET_API_URL).
// ============================================================================

import { formatMeetUrl, getMeetApiUrl } from "@/lib/meet-url";

export function getAuthToken(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/(?:^|;\s*)access_token=([^;]+)/);
  if (match && match[1]) return decodeURIComponent(match[1]);
  try {
    return window.localStorage.getItem("access_token") ?? "";
  } catch {
    return "";
  }
}

export interface GeneratedMeetingResult {
  url: string;
  roomId: string;
}

/**
 * Creates a meeting room on the meeting API server. Throws when the server cannot be reached or refuses (a 401
 * error carries `status: 401`): a made-up room code would be a link that leads nowhere.
 */
export async function createAirSendMeeting(title?: string): Promise<GeneratedMeetingResult> {
  const token = getAuthToken();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${getMeetApiUrl()}/api/rooms`, {
    method: "POST",
    headers,
    credentials: "include",
    body: JSON.stringify({ title: title?.trim() || "AirSend Meeting" }),
  });
  if (res.status === 401) throw Object.assign(new Error("Sign in to create a meeting"), { status: 401 });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || "Could not create the meeting");
  }
  const data = (await res.json()) as { roomId?: string };
  if (!data.roomId) throw new Error("The meeting server returned no room");
  return { url: formatMeetUrl(data.roomId), roomId: data.roomId };
}
