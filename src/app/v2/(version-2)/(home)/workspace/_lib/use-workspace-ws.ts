// ============================================================================
// useWorkspaceWS — WebSocket hook for real-time workspace updates
// ============================================================================

"use client";

import { useEffect, useRef, useCallback } from "react";
import { useChatStore } from "./chat-store";
import { useVoiceStore } from "./voice-store";
import { useAccessStore } from "./access-store";
import {
  getWorkspaceWsUrl,
  getAuthToken,
  isValidUUID,
  toMessage,
  toDMMessage,
  toAttachment,
  toTeam,
  toChannel,
  toMeeting,
  toCallRecord,
  toLiveCallParticipant,
  toWorkspaceFile,
  toChatTask,
  toDeletedBy,
} from "./api";
import type { NotificationType, PresenceStatus } from "./chat-types";
import { useReadReceipts } from "./read-receipts";
import { refreshMyTasks } from "../../tasks/_lib/my-tasks-store";
import {
  WorkspaceNotificationSourceType,
  WorkspaceWSEvent,
  type WorkspaceWSIncoming,
} from "./ws-events";

export { WorkspaceWSEvent, WorkspaceNotificationSourceType } from "./ws-events";
export type { WorkspaceWSIncoming, WorkspaceWSPayloadMap } from "./ws-events";

export function useWorkspaceWS(email: string | undefined) {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mountedRef = useRef(true);
  const everOpenedRef = useRef(false);

  const connect = useCallback(() => {
    if (!email || !mountedRef.current) return;
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    try {
      // The server authenticates the upgrade with the access_token cookie;
      // browsers can't set headers on WebSockets, so the token also goes in
      // the query when it is readable (never the email — identity comes
      // from the token).
      const baseWs = getWorkspaceWsUrl().replace(/\/+$/, "");
      const token = getAuthToken();
      const url = token ? `${baseWs}/ws?token=${encodeURIComponent(token)}` : `${baseWs}/ws`;
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        // Store WS ref in Zustand so sendMessage can use it
        useChatStore.getState().setWS(ws);

        // Subscribe to all teams and channels the user has (the server
        // checks each one and answers subscribe.denied when not allowed).
        const { teams, channels } = useChatStore.getState();
        subscribeAll(ws, "team", teams.map((t) => t.id));
        subscribeAll(ws, "channel", channels.map((c) => c.id));

        // After a reconnect, anything sent while the socket was down is missing: pull the open conversation's delta
        // and send whatever was queued offline.
        const chat = useChatStore.getState();
        if (everOpenedRef.current) {
          if (chat.activeChannelId) void chat.fetchMessages(chat.activeChannelId, chat.currentUserId);
          if (chat.activeDmId) void chat.fetchDMMessages(chat.activeDmId);
          refreshAfterReconnect();
        }
        everOpenedRef.current = true;
        void chat.flushOutbox();
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as WorkspaceWSIncoming;
          handleWSEvent(msg);
        } catch {
          // ignore non-JSON
        }
      };

      ws.onclose = (ev) => {
        useChatStore.getState().setWS(null);
        if (mountedRef.current) {
          // 4001: the session token expired — reconnect right away with
          // the refreshed cookie, and refetch what may have changed.
          const expired = ev.code === 4001;
          if (expired) refreshAfterReconnect();
          reconnectRef.current = setTimeout(connect, expired ? 500 : 3000);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch (err) {
      console.error("[Workspace WS] Connection error:", err);
      if (mountedRef.current) {
        reconnectRef.current = setTimeout(connect, 5000);
      }
    }
  }, [email]);

  // Subscribe to new channels / teams when they change
  const subscribeTo = useCallback((kind: "team" | "channel", ids: string[]) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    subscribeAll(ws, kind, ids);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    connect();
    return () => {
      mountedRef.current = false;
      clearTimeout(reconnectRef.current);
      const ws = wsRef.current;
      wsRef.current = null;
      if (!ws) return;
      ws.onclose = null;
      ws.onerror = null;
      ws.onmessage = null;
      if (useChatStore.getState()._ws === ws) useChatStore.getState().setWS(null);
      if (ws.readyState === WebSocket.CONNECTING) {
        ws.onopen = () => ws.close();
      } else {
        ws.close();
      }
    };
  }, [connect]);

  // Re-subscribe when channels or teams change (teams usually load after
  // the socket opens, so team events would otherwise never arrive).
  useEffect(() => {
    const initial = useChatStore.getState();
    let prevChannels = initial.channels.map((c) => c.id).join(",");
    let prevTeams = initial.teams.map((t) => t.id).join(",");
    const unsub = useChatStore.subscribe((state) => {
      const channelIds = state.channels.map((c) => c.id).join(",");
      if (channelIds !== prevChannels) {
        prevChannels = channelIds;
        subscribeTo("channel", state.channels.map((c) => c.id));
      }
      const teamIds = state.teams.map((t) => t.id).join(",");
      if (teamIds !== prevTeams) {
        prevTeams = teamIds;
        subscribeTo("team", state.teams.map((t) => t.id));
      }
    });
    return unsub;
  }, [subscribeTo]);

  return wsRef;
}

function subscribeAll(ws: WebSocket, kind: "team" | "channel", ids: string[]) {
  const key = kind === "team" ? "team_id" : "channel_id";
  for (const id of ids) {
    if (!isValidUUID(id)) continue; // mock data
    ws.send(JSON.stringify({ type: `subscribe.${kind}`, payload: { [key]: id } }));
  }
}

// ── Permission & membership changes ──
//
// The server broadcasts *that* something changed, never anyone's resolved
// permissions; each client refetches its own. Refetches are debounced per
// team so a burst of changes (e.g. editing a role) costs one round trip.

const pendingTeamRefresh = new Map<string, ReturnType<typeof setTimeout>>();

function refreshTeamAccess(teamId: string | undefined, opts: { members?: boolean; channels?: boolean } = {}) {
  if (!teamId || !isValidUUID(teamId)) return;
  clearTimeout(pendingTeamRefresh.get(teamId));
  pendingTeamRefresh.set(
    teamId,
    setTimeout(() => {
      pendingTeamRefresh.delete(teamId);
      const chat = useChatStore.getState();
      const email = chat.currentUserId;
      useAccessStore.getState().invalidateTeam(teamId);
      if (opts.members !== false) void chat.fetchMembers(teamId, email);
      if (opts.channels !== false && teamId === chat.activeTeamId) void chat.fetchChannels(teamId, email);
    }, 250 + Math.random() * 500), // jitter spreads the refetch load across clients
  );
}

function refreshAfterReconnect() {
  const { activeTeamId } = useChatStore.getState();
  refreshTeamAccess(activeTeamId ?? undefined);
}

const isMe = (email?: string) =>
  !!email && email.toLowerCase() === (useChatStore.getState().currentUserId || "").toLowerCase();

// ── Handle incoming WebSocket events ──

function handleWSEvent(msg: WorkspaceWSIncoming) {
  const store = useChatStore.getState();

  switch (msg.event) {
    case WorkspaceWSEvent.MessageAck: {
      const data = msg.data;
      if (!data.message || !data.temp_id) break;
      store.noteSendAck(data.temp_id, toMessage(data.message));
      break;
    }

    // DM sent over the socket (dm.send): same flow as message.ack / message.error.
    case WorkspaceWSEvent.DMMessageAck: {
      const data = msg.data;
      if (!data?.message || !data.temp_id) break;
      store.noteSendAck(data.temp_id, toDMMessage(data.message), "dm");
      break;
    }

    case WorkspaceWSEvent.DMMessageError:
    case WorkspaceWSEvent.MessageError: {
      const data = msg.data;
      // Not dropped: the outbox retries it over HTTP and marks it failed if that is refused too.
      if (data.temp_id) store.noteSendError(data.temp_id, data.error);
      break;
    }

    case WorkspaceWSEvent.MessageCreated: {
      const data = msg.data;
      if (!data.message) break;
      const newMsg = toMessage(data.message);
      if (store.messages.some((m) => m.id === newMsg.id)) break;
      if (newMsg.authorId === store.currentUserId) break;
      useChatStore.setState((s) => ({
        messages: [...s.messages, newMsg],
      }));
      store.noteIncoming(newMsg.channelId, newMsg, true);
      break;
    }

    // Someone (me in another tab, too) read a channel / DM up to read_at: drives the "seen" eye on my messages.
    case WorkspaceWSEvent.ConversationRead: {
      const data = msg.data;
      if (!data?.conversation_id || !data.email || !data.read_at) break;
      useReadReceipts.getState().apply(data.conversation_id, data.email, data.read_at);
      break;
    }

    case WorkspaceWSEvent.DMMessageCreated: {
      const data = msg.data;
      if (!data?.message) break;
      const conversationId = data.conversation_id ?? data.message.conversation_id;
      if (!conversationId) break;
      store.receiveDMMessage(conversationId, toDMMessage(data.message));
      if (!store.directMessages.some((d) => d.id === conversationId)) {
        void store.fetchDMs(store.currentUserId);
      }
      break;
    }

    // A file was attached to a message (channel or DM). The bytes live in the files service; this carries the reference.
    case WorkspaceWSEvent.MessageAttachment: {
      const data = msg.data;
      if (!data?.message_id || !data.attachment) break;
      store.addMessageAttachment(data.message_id, toAttachment(data.attachment));
      break;
    }

    case WorkspaceWSEvent.DMCreated:
    case WorkspaceWSEvent.DMUpdated:
    case WorkspaceWSEvent.DMMemberAdded:
    case WorkspaceWSEvent.DMMemberRemoved:
    case WorkspaceWSEvent.DMMemberRoleChanged: {
      void useChatStore.getState().fetchDMs(useChatStore.getState().currentUserId);
      break;
    }

    case WorkspaceWSEvent.CallStarted:
    case WorkspaceWSEvent.CallEnded: {
      if (typeof window !== "undefined") window.dispatchEvent(new Event("airsend:call-event"));
      break;
    }

    case WorkspaceWSEvent.DMMessageAttachment: {
      const data = msg.data;
      if (!data?.message_id || !data.attachment) break;
      store.addMessageAttachment(data.message_id, toAttachment(data.attachment));
      // The message itself may not be loaded yet (another tab / the partner's file): pull the conversation.
      if (data.conversation_id && !(useChatStore.getState().dmMessages[data.conversation_id] ?? []).some((m) => m.id === data.message_id)) {
        void useChatStore.getState().fetchDMMessages(data.conversation_id);
      }
      break;
    }

    case WorkspaceWSEvent.MessageUpdated: {
      const data = msg.data;
      if (!data.message) break;
      const updated = toMessage(data.message);
      useChatStore.setState((s) => ({
        messages: s.messages.map((m) => (m.id === updated.id ? updated : m)),
      }));
      break;
    }

    // Deleted for everyone ("deleted by <name>"); restored = the author's undo.
    case WorkspaceWSEvent.MessageDeleted:
    case WorkspaceWSEvent.DMMessageDeleted: {
      const data = msg.data;
      if (data.message_id) store.noteDeleted(data.message_id, toDeletedBy(data));
      break;
    }

    case WorkspaceWSEvent.MessageRestored: {
      if (!msg.data.message) break;
      store.noteRestored(toMessage(msg.data.message));
      break;
    }

    case WorkspaceWSEvent.DMMessageRestored: {
      if (!msg.data.message) break;
      store.noteRestored(toDMMessage(msg.data.message));
      break;
    }

    // Reactions by anyone (me in another tab too); mine from this tab are already applied, and applying twice is a no-op.
    case WorkspaceWSEvent.MessageReactionAdded:
    case WorkspaceWSEvent.MessageReactionRemoved: {
      const data = msg.data;
      if (!data?.message_id || !data.emoji || !data.user) break;
      store.applyRemoteReaction(data.message_id, data.emoji, data.user, msg.event === WorkspaceWSEvent.MessageReactionAdded);
      break;
    }

    case WorkspaceWSEvent.MessagePinned:
    case WorkspaceWSEvent.MessageUnpinned: {
      const data = msg.data;
      useChatStore.setState((s) => ({
        messages: s.messages.map((m) =>
          m.id === data.message_id ? { ...m, isPinned: data.pinned } : m,
        ),
      }));
      break;
    }

    case WorkspaceWSEvent.ChannelCreated: {
      // Private channels arrive as an id only: refetch, the server lists
      // them only for members who can see them.
      const data = msg.data;
      if (data.channel) {
        const ch = toChannel(data.channel);
        useChatStore.setState((s) => {
          if (s.channels.some((c) => c.id === ch.id)) return s;
          return { channels: [...s.channels, ch] };
        });
      }
      // My exact permissions in it come with the refetch.
      refreshTeamAccess(data.team_id ?? msg.team, { members: false });
      break;
    }

    case WorkspaceWSEvent.ChannelUpdated: {
      // Lock / announcement / visibility changes alter what I may do there:
      // keep my last known permissions until the refetch replaces them.
      const data = msg.data;
      if (data.channel) {
        const ch = toChannel(data.channel);
        useChatStore.setState((s) => ({
          channels: s.channels.map((c) =>
            c.id === ch.id ? { ...ch, myPermissions: c.myPermissions, isPinned: c.isPinned, unreadCount: c.unreadCount } : c,
          ),
        }));
      }
      refreshTeamAccess(data.team_id ?? msg.team, { members: false });
      break;
    }

    case WorkspaceWSEvent.ChannelPermissionsChanged: {
      const data = msg.data;
      if (data.channel_id) useAccessStore.getState().invalidateChannel(data.channel_id);
      refreshTeamAccess(msg.team, { members: false });
      break;
    }

    // ── Roles, role assignments, timeouts ──
    case WorkspaceWSEvent.RoleCreated:
    case WorkspaceWSEvent.RoleUpdated:
    case WorkspaceWSEvent.RoleDeleted: {
      // Anyone holding the role may have gained or lost permissions.
      refreshTeamAccess(msg.team ?? msg.data?.team_id);
      break;
    }

    case WorkspaceWSEvent.MemberRoleChanged:
    case WorkspaceWSEvent.MemberRoleAssigned: {
      const data = msg.data;
      // Others' role changes only affect the member list; mine affect everything.
      refreshTeamAccess(msg.team, { channels: isMe(data.email) });
      break;
    }

    case WorkspaceWSEvent.MemberTimeoutSet:
    case WorkspaceWSEvent.MemberTimeoutCleared: {
      // The member list carries timed_out_until; a timeout on me also
      // changes what I may do in every channel.
      const data = msg.data;
      refreshTeamAccess(msg.team ?? data?.team_id, { channels: isMe(data.id) });
      break;
    }

    case WorkspaceWSEvent.MemberJoined:
    case WorkspaceWSEvent.MemberRemoved: {
      refreshTeamAccess(msg.team, { channels: false });
      break;
    }

    case WorkspaceWSEvent.SubscribeDenied:
      break; // the server refused a stream we may not see; nothing to do

    case WorkspaceWSEvent.ChannelDeleted: {
      const data = msg.data;
      useChatStore.setState((s) => ({
        channels: s.channels.filter((c) => c.id !== data.channel_id),
      }));
      break;
    }

    case WorkspaceWSEvent.TeamUpdated: {
      const data = msg.data;
      if (data.team) {
        const team = toTeam(data.team);
        useChatStore.setState((s) => ({
          teams: s.teams.map((t) => (t.id === team.id ? team : t)),
        }));
      }
      break;
    }

    case WorkspaceWSEvent.TypingStart:
    case WorkspaceWSEvent.TypingStop: {
      const data = msg.data;
      if (data.email === store.currentUserId) break;
      useChatStore.setState((s) => {
        const filtered = s.typingIndicators.filter(
          (t) => !(t.userId === data.email && t.channelId === data.channel_id),
        );
        if (data.is_typing) {
          return {
            typingIndicators: [
              ...filtered,
              { userId: data.email, userName: data.name, channelId: data.channel_id, timestamp: Date.now() },
            ],
          };
        }
        return { typingIndicators: filtered };
      });
      break;
    }

    // ── Member Status & Presence ──
    case WorkspaceWSEvent.MemberStatusChanged: {
      const data = msg.data;
      if (data.email) {
        const nextStatus = data.status as PresenceStatus;
        const hasCustom = data.custom_status !== undefined;
        const nextCustom = hasCustom ? (data.custom_status || undefined) : undefined;
        useChatStore.setState((s) => ({
          members: s.members.map((m) =>
            m.email === data.email || m.userId === data.email
              ? {
                  ...m,
                  status: nextStatus || m.status,
                  customStatus: hasCustom ? nextCustom : m.customStatus,
                }
              : m
          ),
          directMessages: s.directMessages.map((dm) =>
            dm.participants.some((p) => p.userId?.toLowerCase() === data.email.toLowerCase())
              ? {
                  ...dm,
                  participants: dm.participants.map((p) =>
                    p.userId?.toLowerCase() === data.email.toLowerCase() && !p.unavailable
                      ? {
                          ...p,
                          status: nextStatus || p.status,
                          customStatus: hasCustom ? nextCustom : p.customStatus,
                        }
                      : p
                  ),
                }
              : dm
          ),
        }));
      }
      break;
    }

    // ── Calls & Video Conferencing ──
    case WorkspaceWSEvent.CallJoined: {
      const data = msg.data;
      const activeCallId = useChatStore.getState().activeCallId;
      if (activeCallId && data.call_id && data.call_id !== activeCallId) break;
      if (data.participant) {
        const p = toLiveCallParticipant(data.participant);
        const pEmail = (p.email || "").toLowerCase();
        useChatStore.setState((s) => {
          const exists = s.callParticipants.some(
            (existing) => existing.id === p.id || (pEmail && (existing.email || "").toLowerCase() === pEmail)
          );
          if (exists) {
            return {
              callParticipants: s.callParticipants.map((existing) =>
                existing.id === p.id || (pEmail && (existing.email || "").toLowerCase() === pEmail) ? p : existing
              ),
            };
          }
          return { callParticipants: [...s.callParticipants, p] };
        });
      }
      break;
    }

    case WorkspaceWSEvent.CallLeft: {
      const data = msg.data;
      const activeCallId = useChatStore.getState().activeCallId;
      if (activeCallId && data.call_id && data.call_id !== activeCallId) break;
      if (data.user_email) {
        const targetEmail = data.user_email.toLowerCase();
        useChatStore.setState((s) => ({
          callParticipants: s.callParticipants.filter((p) => (p.email || "").toLowerCase() !== targetEmail),
        }));
      }
      break;
    }

    case WorkspaceWSEvent.CallStateChanged: {
      const data = msg.data;
      const activeCallId = useChatStore.getState().activeCallId;
      if (activeCallId && data.call_id && data.call_id !== activeCallId) break;
      if (data.user_email) {
        const targetEmail = data.user_email.toLowerCase();
        useChatStore.setState((s) => ({
          callParticipants: s.callParticipants.map((p) => {
            if ((p.email || "").toLowerCase() !== targetEmail) return p;
            return {
              ...p,
              isAudioMuted: data.state?.is_muted !== undefined ? data.state.is_muted : p.isAudioMuted,
              isVideoOff: data.state?.is_camera_off !== undefined ? data.state.is_camera_off : p.isVideoOff,
              isScreenSharing:
                data.state?.is_screen_sharing !== undefined ? data.state.is_screen_sharing : p.isScreenSharing,
              isHandRaised:
                data.state?.is_hand_raised !== undefined ? data.state.is_hand_raised : p.isHandRaised,
            };
          }),
        }));
      }
      break;
    }

    case WorkspaceWSEvent.CallSignal: {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("airsend:call-signal", { detail: msg.data }));
      }
      break;
    }

    case WorkspaceWSEvent.CallMissed: {
      const data = msg.data;
      if (data.call) {
        const rec = toCallRecord(data.call);
        useChatStore.setState((s) => ({
          callRecords: [rec, ...s.callRecords],
          notifications: [
            {
              id: `notif-${Date.now()}`,
              type: "call_missed",
              teamId: rec.teamId || store.activeTeamId || "",
              fromUserId: rec.callerId,
              fromUserName: rec.callerName,
              content: `Missed call from ${rec.callerName}`,
              isRead: false,
              createdAt: new Date().toISOString(),
            },
            ...s.notifications,
          ],
        }));
      }
      break;
    }

    // ── Meetings & Calendar ──
    case WorkspaceWSEvent.MeetingCreated:
    case WorkspaceWSEvent.MeetingChannelLive:
    case WorkspaceWSEvent.MeetingInvited: {
      const data = msg.data;
      if (data.meeting) {
        const m = toMeeting(data.meeting);
        useChatStore.setState((s) => {
          const exists = s.meetings.some((item) => item.id === m.id);
          const updated = exists
            ? s.meetings.map((item) => (item.id === m.id ? m : item))
            : [m, ...s.meetings];
          return { meetings: updated };
        });
      }
      break;
    }

    case WorkspaceWSEvent.MeetingUpdated: {
      const data = msg.data;
      if (data.meeting) {
        const m = toMeeting(data.meeting);
        useChatStore.setState((s) => {
          const exists = s.meetings.some((item) => item.id === m.id);
          return {
            meetings: exists
              ? s.meetings.map((item) => (item.id === m.id ? m : item))
              : [m, ...s.meetings],
          };
        });
      }
      break;
    }

    case WorkspaceWSEvent.MeetingDeleted: {
      const data = msg.data;
      if (data.meeting_id) {
        useChatStore.setState((s) => ({
          meetings: s.meetings.filter((m) => m.id !== data.meeting_id),
        }));
      }
      break;
    }

    // ── Tasks & Planner ──
    case WorkspaceWSEvent.TaskCreated:
    case WorkspaceWSEvent.TaskAssigned: {
      refreshMyTasks();
      const data = msg.data;
      if (data.task) {
        const t = toChatTask(data.task);
        useChatStore.setState((s) => {
          if (s.tasks.some((item) => item.id === t.id)) return s;
          return { tasks: [t, ...s.tasks] };
        });
      }
      break;
    }

    case WorkspaceWSEvent.TaskUpdated: {
      refreshMyTasks();
      const data = msg.data;
      if (data.task) {
        const t = toChatTask(data.task);
        useChatStore.setState((s) => ({
          tasks: s.tasks.map((item) => (item.id === t.id ? t : item)),
        }));
      }
      break;
    }

    case WorkspaceWSEvent.TaskDeleted: {
      refreshMyTasks();
      const data = msg.data;
      if (data.task_id) {
        useChatStore.setState((s) => ({
          tasks: s.tasks.filter((t) => t.id !== data.task_id),
        }));
      }
      break;
    }

    // ── Files & Cloud Storage ──
    case WorkspaceWSEvent.FileUploaded: {
      const data = msg.data;
      if (data.file) {
        const f = toWorkspaceFile(data.file);
        useChatStore.setState((s) => {
          if (s.files.some((item) => item.id === f.id)) return s;
          return { files: [f, ...s.files] };
        });
      }
      break;
    }

    case WorkspaceWSEvent.FileDeleted: {
      const data = msg.data;
      if (data.file_id) {
        useChatStore.setState((s) => ({
          files: s.files.filter((f) => f.id !== data.file_id),
        }));
      }
      break;
    }

    // ── Activity Feed Notifications ──
    case WorkspaceWSEvent.NotificationNew: {
      const data = msg.data;
      if (data.notification) {
        const n = data.notification;
        const notifType: NotificationType =
          n.type === WorkspaceNotificationSourceType.MeetingInvite
            ? "meeting_invite"
            : n.type === WorkspaceNotificationSourceType.CallMissed
              ? "call_missed"
              : n.type === WorkspaceNotificationSourceType.TaskAssigned
                ? "task_assigned"
                : "system";
        useChatStore.setState((s) => ({
          notifications: [
            {
              id: n.id || `notif-${Date.now()}`,
              type: notifType,
              teamId: s.activeTeamId || "",
              fromUserId: n.recipient_email,
              fromUserName: n.title,
              content: n.body || n.title,
              isRead: false,
              createdAt: n.created_at || new Date().toISOString(),
            },
            ...s.notifications,
          ],
        }));
      }
      break;
    }

    // ── Workflows & Automations ──
    case WorkspaceWSEvent.WorkflowCreated: {
      const data = msg.data;
      if (data?.workflow) {
        const wf = data.workflow;
        useChatStore.setState((s) => {
          if (s.workflows.some((w) => w.id === wf.id)) return s;
          return {
            workflows: [
              {
                id: wf.id,
                teamId: wf.team_id,
                name: wf.name,
                description: wf.description,
                triggerType: wf.trigger_type,
                triggerConfig: wf.trigger_config || {},
                actions: wf.actions || [],
                isActive: wf.is_active,
                webhookToken: wf.webhook_token,
                runCount: wf.run_count || 0,
                lastRunAt: wf.last_run_at,
                createdBy: wf.created_by,
                createdAt: wf.created_at,
                updatedAt: wf.updated_at,
              },
              ...s.workflows,
            ],
          };
        });
      }
      break;
    }

    case WorkspaceWSEvent.WorkflowUpdated: {
      const data = msg.data;
      if (data?.workflow) {
        const wf = data.workflow;
        useChatStore.setState((s) => ({
          workflows: s.workflows.map((item) =>
            item.id === wf.id
              ? {
                  ...item,
                  name: wf.name,
                  description: wf.description,
                  triggerType: wf.trigger_type,
                  triggerConfig: wf.trigger_config || {},
                  actions: wf.actions || [],
                  isActive: wf.is_active,
                  webhookToken: wf.webhook_token,
                  runCount: wf.run_count ?? item.runCount,
                  lastRunAt: wf.last_run_at ?? item.lastRunAt,
                  updatedAt: wf.updated_at,
                }
              : item
          ),
        }));
      }
      break;
    }

    case WorkspaceWSEvent.WorkflowDeleted: {
      const data = msg.data;
      if (data?.workflow_id) {
        useChatStore.setState((s) => ({
          workflows: s.workflows.filter((w) => w.id !== data.workflow_id),
        }));
      }
      break;
    }

    case WorkspaceWSEvent.WorkflowRun: {
      const data = msg.data;
      if (data?.run) {
        const r = data.run;
        useChatStore.getState().addWorkflowRun({
          id: r.id,
          workflowId: r.workflow_id,
          teamId: r.team_id,
          triggerType: r.trigger_type,
          triggerPayload: r.trigger_payload || {},
          status: r.status,
          actionsExecuted: r.actions_executed || [],
          logs: r.logs || "",
          durationMs: r.duration_ms || 0,
          executedAt: r.executed_at,
        });
      }
      break;
    }

    // ── Voice channels ──
    case WorkspaceWSEvent.VoiceJoined: {
      const data = msg.data;
      const voiceState = useVoiceStore.getState();
      if (voiceState.channelId === data.channel_id && data.user_email !== store.currentUserId) {
        useVoiceStore.getState().addParticipant({
          id: data.session?.id ?? "",
          channelId: data.channel_id,
          userEmail: data.user_email,
          joinedAt: new Date().toISOString(),
          isMuted: false,
          isDeafened: false,
        });
      }
      break;
    }

    case WorkspaceWSEvent.VoiceLeft: {
      const data = msg.data;
      const voiceState = useVoiceStore.getState();
      if (voiceState.channelId === data.channel_id) {
        voiceState.removeParticipant(data.user_email);
      }
      break;
    }

    case WorkspaceWSEvent.VoiceSignal: {
      const data = msg.data;
      const voiceState = useVoiceStore.getState();
      if (voiceState.channelId === data.channel_id) {
        voiceState.handleSignal(data.from_email, data.signal_type, data.payload, store.currentUserId);
      }
      break;
    }

    case WorkspaceWSEvent.VoiceMuteUpdate: {
      const data = msg.data;
      const voiceState = useVoiceStore.getState();
      if (voiceState.channelId === data.channel_id) {
        useVoiceStore.setState((s) => ({
          participants: s.participants.map((p) =>
            p.userEmail === data.user_email
              ? { ...p, isMuted: data.is_muted, isDeafened: data.is_deafened }
              : p,
          ),
        }));
      }
      break;
    }

    case WorkspaceWSEvent.Pong:
      break;

    default:
      break;
  }
}
