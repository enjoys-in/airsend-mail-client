"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isValidUUID, workspaceApi, type ServerCallRoomParticipant } from "../../api";
import { useChatStore } from "../../chat-store";
import type { MeetingPresence, PresenceParticipant } from "../types";
import {
  fetchRoomInfo,
  fetchRoomPresence,
  type MeetingRoomInfo,
  type MeetingRoomPresence,
} from "./meeting-service";
import { createPoller, type Poller } from "./poller";

// ---------------------------------------------------------------------------
// useMeetingPresence: who is in this meeting right now, from real sources only.
//   1. the ../meeting server (GET /api/rooms/:id/presence), the LiveKit room behind meet.airsend.in
//   2. the workspace server's call roster (only for UUID call ids; the call APIs ignore anything else)
// merged by email / identity. The organiser comes from the workspace Meeting record, else the meeting server's host
// name, else the participant who is the host; it is never invented. Nobody is counted who has not actually joined.
// ---------------------------------------------------------------------------

export interface UseMeetingPresenceOptions {
  roomId: string;
  selfEmail?: string;
  selfName?: string;
  enabled?: boolean;
  /** Poll interval while the tab is visible (the WebSocket roster events trigger a re-read in between). */
  pollMs?: number;
}

const DEFAULT_POLL_MS = 15_000;
const MAX_BACKOFF_MS = 120_000;
/** A room nobody watches any more stops polling after this (a re-mount or StrictMode's double mount keeps it). */
const LINGER_MS = 1_000;

const norm = (value?: string | null) => (value ?? "").trim().toLowerCase();

function fromWorkspace(p: ServerCallRoomParticipant, selfEmail: string): PresenceParticipant {
  return {
    id: p.id,
    name: p.display_name || p.user_email,
    email: p.user_email,
    isHost: p.role === "host",
    isSelf: !!selfEmail && norm(p.user_email) === selfEmail,
    micMuted: p.is_muted,
    cameraOff: p.is_camera_off,
  };
}

// ---------------------------------------------------------------------------
// One poller per room, shared by every component that shows it (subscribers come and go; the loop does not restart).
// ---------------------------------------------------------------------------

interface RoomSnapshot {
  info: MeetingRoomInfo | null;
  live: MeetingRoomPresence | null;
  roster: ServerCallRoomParticipant[] | null;
  loading: boolean;
  error?: string;
}

interface Subscriber {
  intervalMs: number;
  email: () => string;
  listener: (snap: RoomSnapshot) => void;
}

interface Room {
  snap: RoomSnapshot;
  subs: Set<Subscriber>;
  poller: Poller;
  infoLoaded: boolean;
  controller?: AbortController;
  linger?: ReturnType<typeof setTimeout>;
  onVisible: () => void;
}

const EMPTY: RoomSnapshot = { info: null, live: null, roster: null, loading: true };
const rooms = new Map<string, Room>();

function emit(room: Room, patch: Partial<RoomSnapshot>) {
  room.snap = { ...room.snap, ...patch };
  for (const s of room.subs) s.listener(room.snap);
}

function createRoom(roomId: string): Room {
  const isWorkspaceCall = isValidUUID(roomId);
  const room = {} as Room;

  const run = async (): Promise<boolean> => {
    room.controller?.abort();
    const controller = new AbortController();
    room.controller = controller;
    const { signal } = controller;
    const email = [...room.subs].map((s) => s.email()).find(Boolean) ?? "";

    const [infoRes, liveRes, rosterRes] = await Promise.allSettled([
      room.infoLoaded ? Promise.resolve(undefined) : fetchRoomInfo(roomId, signal),
      fetchRoomPresence(roomId, signal),
      isWorkspaceCall && email ? workspaceApi.getCallParticipants(roomId, email) : Promise.resolve(undefined),
    ]);
    if (signal.aborted || rooms.get(roomId) !== room) return true;

    let reachedSomething = false;
    const patch: Partial<RoomSnapshot> = {};
    if (infoRes.status === "fulfilled" && infoRes.value !== undefined) {
      if (infoRes.value) {
        reachedSomething = true;
        room.infoLoaded = true; // title / host / ended: asked once per room
      }
      patch.info = infoRes.value;
    }
    if (liveRes.status === "fulfilled") {
      if (liveRes.value) reachedSomething = true;
      patch.live = liveRes.value;
    }
    if (rosterRes.status === "fulfilled" && rosterRes.value !== undefined) {
      reachedSomething = true;
      patch.roster = rosterRes.value.filter((p) => !p.left_at);
    }
    patch.error = reachedSomething ? undefined : "Could not load who is in this meeting";
    patch.loading = false;
    emit(room, patch);
    return reachedSomething;
  };

  Object.assign(room, {
    snap: EMPTY,
    subs: new Set<Subscriber>(),
    infoLoaded: false,
    poller: createPoller({ run, intervalMs: DEFAULT_POLL_MS, maxBackoffMs: MAX_BACKOFF_MS }),
    onVisible: () => {
      if (document.visibilityState === "visible") room.poller.resume();
    },
  });
  return room;
}

const fastest = (room: Room) => Math.min(...[...room.subs].map((s) => s.intervalMs));

function subscribeRoom(roomId: string, sub: Subscriber): () => void {
  let room = rooms.get(roomId);
  if (!room) {
    room = createRoom(roomId);
    rooms.set(roomId, room);
    document.addEventListener("visibilitychange", room.onVisible);
  }
  clearTimeout(room.linger);
  room.subs.add(sub);
  room.poller.setInterval(fastest(room));
  room.poller.start();
  sub.listener(room.snap);
  const r = room;
  return () => {
    r.subs.delete(sub);
    if (r.subs.size) return void r.poller.setInterval(fastest(r));
    r.linger = setTimeout(() => {
      if (r.subs.size) return;
      r.poller.stop();
      r.controller?.abort();
      document.removeEventListener("visibilitychange", r.onVisible);
      if (rooms.get(roomId) === r) rooms.delete(roomId);
    }, LINGER_MS);
  };
}

export function useMeetingPresence({
  roomId,
  selfEmail = "",
  selfName = "",
  enabled = true,
  pollMs = DEFAULT_POLL_MS,
}: UseMeetingPresenceOptions): MeetingPresence {
  const [snap, setSnap] = useState<RoomSnapshot>(EMPTY);
  const { info, live, roster, loading, error } = snap;

  const meetings = useChatStore((s) => s.meetings);
  // The WS handler adds call.joined / call.left participants to the store without tagging the call, so the store is only
  // used as a signal ("something changed, re-read the roster now"), never as the roster itself.
  const storeSignal = useChatStore((s) => s.callParticipants.map((p) => `${p.id}:${p.email}`).join("|"));

  const selfKey = norm(selfEmail);
  const selfRef = useRef(selfEmail);
  selfRef.current = selfEmail;

  const active = enabled && !!roomId;

  // One shared poller per room: polls every `pollMs` (the fastest any viewer asks for) while the tab is visible, not at
  // all while it is hidden, backs off on failures and stops shortly after the last viewer unmounts.
  useEffect(() => {
    if (!active) {
      setSnap({ ...EMPTY, loading: false });
      return;
    }
    setSnap(EMPTY); // a different room starts from nothing (never show the previous room's people)
    return subscribeRoom(roomId, { intervalMs: pollMs, email: () => selfRef.current, listener: setSnap });
  }, [roomId, active, pollMs]);

  // Someone joined or left (WebSocket): re-read now, merged with other changes, without restarting the loop.
  const seenSignal = useRef(storeSignal);
  useEffect(() => {
    if (seenSignal.current === storeSignal) return;
    seenSignal.current = storeSignal;
    if (active) rooms.get(roomId)?.poller.poke();
  }, [storeSignal, roomId, active]);

  const refresh = useCallback(() => {
    if (active) rooms.get(roomId)?.poller.poke();
  }, [roomId, active]);

  return useMemo<MeetingPresence>(() => {
    // Merge: workspace roster first (it knows mic / camera / role), then meeting-server entries not already listed.
    const merged = new Map<string, PresenceParticipant>();
    for (const p of roster ?? []) merged.set(norm(p.user_email) || p.id, fromWorkspace(p, selfKey));
    for (const p of live?.participants ?? []) {
      const key = norm(p.identity);
      if (merged.has(key)) {
        const existing = merged.get(key)!;
        if (p.isHost && !existing.isHost) merged.set(key, { ...existing, isHost: true });
        continue;
      }
      merged.set(key, {
        id: p.identity,
        name: p.name,
        isHost: p.isHost,
        isSelf: !!selfKey && key === selfKey,
      });
    }
    const participants = [...merged.values()].map((p) =>
      p.isSelf && (!p.name || p.name === "You") && selfName ? { ...p, name: selfName } : p,
    );

    // Organiser: the workspace Meeting record, else the meeting server's host, else whoever is the host. Never made up.
    const record = meetings.find((m) => m.id === roomId || (m.meetingUrl && m.meetingUrl.includes(roomId)));
    const hostEntry = participants.find((p) => p.isHost);
    let organizer: MeetingPresence["organizer"] = null;
    if (record?.organizerName) {
      organizer = {
        name: record.organizerName,
        email: record.organizerId?.includes("@") ? record.organizerId : participants.find((p) => p.name === record.organizerName)?.email,
      };
    } else if (live?.hostName || info?.hostName) {
      const name = (live?.hostName || info?.hostName) as string;
      organizer = { name, email: participants.find((p) => p.isHost && p.name === name)?.email };
    } else if (hostEntry) {
      organizer = { name: hostEntry.name, email: hostEntry.email };
    }

    const ended = !!(live?.ended || info?.ended);
    const answered = live?.exists === false || info?.exists === false;
    const source: MeetingPresence["source"] = live ? "meeting" : roster ? "workspace" : "none";

    return {
      loading,
      exists: ended || answered ? false : info || live || roster ? true : null,
      ended,
      title: info?.title || record?.title,
      organizer,
      participants,
      count: participants.length,
      source,
      error,
      refresh,
    };
  }, [roster, live, info, meetings, roomId, selfKey, selfName, loading, error, refresh]);
}
