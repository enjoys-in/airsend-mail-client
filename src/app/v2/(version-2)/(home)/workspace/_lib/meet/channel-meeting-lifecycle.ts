"use client";

import { isValidUUID, parseMeetInput, toMessage, workspaceApi, WorkspaceApiError } from "../api";
import { useChatStore } from "../chat-store";
import type { ChatMessage, Meeting } from "../chat-types";
import { meetingPhase } from "./meeting-state";
import { fetchRoomPresence } from "./presence/meeting-service";

const norm = (value?: string | null) => (value ?? "").trim().toLowerCase();

/** Prevent duplicate lifecycle actions/messages within a session. */
const postedEventKeys = new Set<string>();
const completedMeetingIds = new Set<string>();

export function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function extractMeetingCallId(meeting: Pick<Meeting, "id" | "meetingUrl">): string {
  const url = (meeting.meetingUrl || "").trim();
  if (url) {
    const parsed = parseMeetInput(url);
    if (parsed && parsed !== url) return parsed;
    const pathMatch = url.match(/\/(?:v2\/workspace\/calls|meet)\/([^/?#]+)/i);
    if (pathMatch?.[1]) return pathMatch[1];
  }
  return meeting.id;
}

export function findMeetingForCall(meetings: Meeting[], callId: string): Meeting | undefined {
  if (!callId) return undefined;
  return meetings.find((m) => {
    if (m.id === callId) return true;
    return extractMeetingCallId(m) === callId || (m.meetingUrl ? m.meetingUrl.includes(callId) : false);
  });
}

export function formatMeetingDuration(startIso?: string, endMs: number = Date.now()): string {
  if (!startIso) return "";
  const startMs = Date.parse(startIso);
  if (!Number.isFinite(startMs)) return "";
  const totalSeconds = Math.max(0, Math.round((endMs - startMs) / 1000));
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins < 60) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
}

export function buildMeetingStartedEventText(title: string, actorName: string): string {
  return `Meeting started: ${title} • Started by ${actorName}`;
}

export function buildMeetingEndedEventText(
  title: string,
  durationText?: string,
  detail?: string,
): string {
  const parts = [`Meeting ended: ${title}`];
  if (durationText) parts.push(`Duration ${durationText}`);
  if (detail) parts.push(detail);
  return parts.join(" • ");
}

export interface ParsedMeetingEvent {
  kind: "started" | "ended";
  title: string;
  actorOrDetail?: string;
  duration?: string;
}

export function parseMeetingEventContent(content: string): ParsedMeetingEvent | null {
  const trimmed = (content || "").trim();
  const startedMatch = trimmed.match(/^(?:📹\s*)?Meeting started:\s*(.+)$/i);
  if (startedMatch) {
    const parts = startedMatch[1].split(" • ").map((s) => s.trim()).filter(Boolean);
    return {
      kind: "started",
      title: parts[0] || "Channel Meeting",
      actorOrDetail: parts.slice(1).join(" • ") || undefined,
    };
  }

  const endedMatch = trimmed.match(/^(?:📞\s*)?Meeting ended:\s*(.+)$/i);
  if (endedMatch) {
    const parts = endedMatch[1].split(" • ").map((s) => s.trim()).filter(Boolean);
    const title = parts[0] || "Channel Meeting";
    let duration: string | undefined;
    const rest: string[] = [];
    for (const part of parts.slice(1)) {
      if (/^Duration\s+/i.test(part)) {
        duration = part.replace(/^Duration\s+/i, "").trim();
      } else {
        rest.push(part);
      }
    }
    return {
      kind: "ended",
      title,
      duration,
      actorOrDetail: rest.join(" • ") || undefined,
    };
  }

  return null;
}

export function isSystemOrMeetingEvent(message: Pick<ChatMessage, "type" | "content">): boolean {
  return message.type === "system" || parseMeetingEventContent(message.content) !== null;
}

export interface PostChannelMeetingEventParams {
  channelId: string;
  meetingId: string;
  kind: "started" | "ended";
  title: string;
  actorName: string;
  durationText?: string;
  detail?: string;
  email?: string;
  keepalive?: boolean;
}

export async function postChannelMeetingEvent({
  channelId,
  meetingId,
  kind,
  title,
  actorName,
  durationText,
  detail,
  email,
  keepalive,
}: PostChannelMeetingEventParams): Promise<void> {
  if (!channelId || !isValidUUID(channelId)) return;

  const dedupeKey = `${meetingId}:${kind}`;
  if (postedEventKeys.has(dedupeKey)) return;

  const content =
    kind === "started"
      ? buildMeetingStartedEventText(title, actorName)
      : buildMeetingEndedEventText(title, durationText, detail);

  // Also avoid duplicates if the exact same event message was already stored in the last 30s
  const store = useChatStore.getState();
  const recentDup = store.messages.some(
    (m) =>
      m.channelId === channelId &&
      m.content === content &&
      Math.abs(Date.now() - Date.parse(m.createdAt)) < 30_000,
  );
  if (recentDup) {
    postedEventKeys.add(dedupeKey);
    return;
  }

  postedEventKeys.add(dedupeKey);

  const effectiveEmail = email || store.currentUserId || "alex@airsend.io";
  const tempId = `sys-${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = new Date().toISOString();

  if (!keepalive) {
    const optimisticMsg: ChatMessage = {
      id: tempId,
      channelId,
      authorId: effectiveEmail,
      authorName: actorName || effectiveEmail,
      content,
      type: "system",
      priority: "normal",
      createdAt: nowIso,
      isEdited: false,
      isPinned: false,
      isPinnedPublic: false,
      mentions: [],
      reactions: [],
      attachments: [],
      threadReplyCount: 0,
      isDeleted: false,
    };

    useChatStore.setState((s) => ({
      messages: [...s.messages, optimisticMsg],
    }));
  }

  const sendWithType = (msgType: "system" | "text") =>
    workspaceApi.sendMessage(
      channelId,
      { content, type: msgType, priority: "normal" },
      effectiveEmail,
      { keepalive },
    );

  try {
    let serverMsg;
    try {
      serverMsg = await sendWithType("system");
    } catch (err) {
      // Fallback to "text" if the backend message schema rejects "system"
      if (err instanceof WorkspaceApiError && err.status >= 400 && err.status < 500) {
        serverMsg = await sendWithType("text");
      } else {
        throw err;
      }
    }

    if (!keepalive && serverMsg) {
      const real = toMessage(serverMsg);
      useChatStore.setState((s) => {
        if (s.messages.some((m) => m.id === real.id)) {
          return { messages: s.messages.filter((m) => m.id !== tempId) };
        }
        if (s.messages.some((m) => m.id === tempId)) {
          return { messages: s.messages.map((m) => (m.id === tempId ? real : m)) };
        }
        return { messages: [...s.messages, real] };
      });
    }
  } catch (err) {
    console.warn("[ChannelMeeting] Failed to persist meeting event message:", err);
  }
}

export interface CompleteMeetingOptions {
  endedByName?: string;
  detail?: string;
  email?: string;
  keepalive?: boolean;
  durationSeconds?: number;
}

export async function completeMeeting(
  meeting: Meeting,
  opts: CompleteMeetingOptions = {},
): Promise<void> {
  if (!meeting || !meeting.id) return;
  if (completedMeetingIds.has(meeting.id)) return;
  if (meeting.status === "completed" || meeting.status === "cancelled") {
    completedMeetingIds.add(meeting.id);
    return;
  }

  completedMeetingIds.add(meeting.id);

  const nowIso = new Date().toISOString();
  const store = useChatStore.getState();
  const effectiveEmail = opts.email || store.currentUserId || "alex@airsend.io";

  // Update Zustand store immediately so channel banner / sidebar / hub clear right away
  useChatStore.setState((s) => ({
    meetings: s.meetings.map((m) =>
      m.id === meeting.id ? { ...m, status: "completed", endTime: nowIso } : m,
    ),
  }));

  const durationText =
    typeof opts.durationSeconds === "number" && opts.durationSeconds >= 0
      ? formatMeetingDuration(new Date(Date.now() - opts.durationSeconds * 1000).toISOString(), Date.now())
      : formatMeetingDuration(meeting.startTime, Date.now());

  const actorName = opts.endedByName || meeting.organizerName || "Organizer";
  const detail = opts.detail ?? "Last participant left";

  const tasks: Promise<unknown>[] = [];

  if (isValidUUID(meeting.id)) {
    tasks.push(
      workspaceApi
        .updateMeetingStatus(meeting.id, "completed", effectiveEmail, { keepalive: opts.keepalive })
        .catch((err) => {
          console.warn("[ChannelMeeting] updateMeetingStatus fallback:", err);
        }),
    );
  }

  if (meeting.channelId && isValidUUID(meeting.channelId)) {
    tasks.push(
      postChannelMeetingEvent({
        channelId: meeting.channelId,
        meetingId: meeting.id,
        kind: "ended",
        title: meeting.title,
        actorName,
        durationText,
        detail,
        email: effectiveEmail,
        keepalive: opts.keepalive,
      }),
    );
  }

  await Promise.allSettled(tasks);
}

export interface CheckAndEndOptions {
  callId: string;
  selfEmail?: string;
  endedByName?: string;
  localOtherCount?: number;
  matchedMeeting?: Meeting;
  durationSeconds?: number;
}

/**
 * Checks whether any other participant remains in the call; if not, marks the
 * associated meeting completed and posts the "Meeting ended" event to its channel.
 */
export async function checkAndEndIfNoParticipantsLeft({
  callId,
  selfEmail = "",
  endedByName,
  localOtherCount = 0,
  matchedMeeting,
  durationSeconds,
}: CheckAndEndOptions): Promise<boolean> {
  const store = useChatStore.getState();
  const effectiveEmail = selfEmail || store.currentUserId || "";
  const selfKey = norm(effectiveEmail);
  const meeting = matchedMeeting ?? findMeetingForCall(store.meetings, callId);

  if (!meeting || meetingPhase(meeting) === "ended") {
    return false;
  }

  // Query both workspace call roster and dedicated meeting presence server
  const [wsRes, meetRes] = await Promise.allSettled([
    isValidUUID(callId) && effectiveEmail
      ? workspaceApi.getCallParticipants(callId, effectiveEmail)
      : Promise.resolve(null),
    fetchRoomPresence(callId),
  ]);

  let reachedServer = false;
  let othersRemaining = 0;

  if (wsRes.status === "fulfilled" && Array.isArray(wsRes.value)) {
    reachedServer = true;
    const activeOthers = wsRes.value.filter(
      (p) => !p.left_at && (!selfKey || norm(p.user_email) !== selfKey),
    );
    othersRemaining += activeOthers.length;
  }

  if (meetRes.status === "fulfilled" && meetRes.value !== null) {
    reachedServer = true;
    if (!meetRes.value.ended) {
      const liveOthers = meetRes.value.participants.filter(
        (p) => !selfKey || norm(p.identity) !== selfKey,
      );
      if (liveOthers.length > 0) {
        othersRemaining = Math.max(othersRemaining, liveOthers.length);
      }
    }
  }

  // If neither server could answer (offline / non-UUID code with meet server down), trust local count
  if (!reachedServer) {
    othersRemaining = localOtherCount;
  }

  if (othersRemaining > 0) {
    return false;
  }

  await completeMeeting(meeting, {
    endedByName,
    detail: "Last participant left",
    email: effectiveEmail,
    durationSeconds,
  });

  return true;
}
