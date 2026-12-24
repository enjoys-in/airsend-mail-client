// ============================================================================
// Strongly-typed WebSocket event enum & payload map for the Workspace socket
// ============================================================================

import type {
  ServerAttachment,
  ServerCallRecord,
  ServerCallRoomParticipant,
  ServerChannel,
  ServerDeletion,
  ServerDMMessage,
  ServerMeeting,
  ServerMessage,
  ServerNotification,
  ServerTask,
  ServerTeam,
  ServerWorkspaceFile,
} from "./api";

export enum WorkspaceWSEvent {
  // ── Messages & DMs ──
  MessageAck = "message.ack",
  MessageError = "message.error",
  MessageCreated = "message.created",
  MessageUpdated = "message.updated",
  MessageDeleted = "message.deleted",
  MessageRestored = "message.restored",
  MessagePinned = "message.pinned",
  MessageUnpinned = "message.unpinned",
  MessageAttachment = "message.attachment",
  MessageReactionAdded = "message.reaction_added",
  MessageReactionRemoved = "message.reaction_removed",

  DMMessageAck = "dm.message.ack",
  DMMessageError = "dm.message.error",
  DMMessageCreated = "dm.message.created",
  DMMessageDeleted = "dm.message.deleted",
  DMMessageRestored = "dm.message.restored",
  DMMessageAttachment = "dm.message.attachment",

  DMCreated = "dm.created",
  DMUpdated = "dm.updated",
  DMMemberAdded = "dm.member.added",
  DMMemberRemoved = "dm.member.removed",
  DMMemberRoleChanged = "dm.member.role_changed",

  ConversationRead = "conversation.read",

  // ── Channels, Teams, Roles & Members ──
  ChannelCreated = "channel.created",
  ChannelUpdated = "channel.updated",
  ChannelDeleted = "channel.deleted",
  ChannelPermissionsChanged = "channel.permissions_changed",

  RoleCreated = "role.created",
  RoleUpdated = "role.updated",
  RoleDeleted = "role.deleted",

  MemberRoleChanged = "member.role_changed",
  MemberRoleAssigned = "member.role_assigned",
  MemberTimeoutSet = "member.timeout_set",
  MemberTimeoutCleared = "member.timeout_cleared",
  MemberJoined = "member.joined",
  MemberRemoved = "member.removed",
  MemberStatusChanged = "member.status_changed",

  TeamUpdated = "team.updated",
  SubscribeDenied = "subscribe.denied",

  // ── Typing ──
  TypingStart = "typing.start",
  TypingStop = "typing.stop",

  // ── Calls & Video Conferencing ──
  CallStarted = "call.started",
  CallEnded = "call.ended",
  CallJoined = "call.joined",
  CallLeft = "call.left",
  CallStateChanged = "call.state_changed",
  CallSignal = "call.signal",
  CallMissed = "call.missed",

  // ── Meetings & Calendar ──
  MeetingCreated = "meeting.created",
  MeetingChannelLive = "meeting.channel_live",
  MeetingInvited = "meeting.invited",
  MeetingUpdated = "meeting.updated",
  MeetingDeleted = "meeting.deleted",

  // ── Tasks & Planner ──
  TaskCreated = "task.created",
  TaskAssigned = "task.assigned",
  TaskUpdated = "task.updated",
  TaskDeleted = "task.deleted",

  // ── Files & Cloud Storage ──
  FileUploaded = "file.uploaded",
  FileDeleted = "file.deleted",

  // ── Notifications ──
  NotificationNew = "notification.new",

  // ── Workflows & Automations ──
  WorkflowCreated = "workflow.created",
  WorkflowUpdated = "workflow.updated",
  WorkflowDeleted = "workflow.deleted",
  WorkflowRun = "workflow.run",

  // ── Voice Channels ──
  VoiceJoined = "voice.joined",
  VoiceLeft = "voice.left",
  VoiceSignal = "voice.signal",
  VoiceMuteUpdate = "voice.mute_update",

  // ── Heartbeat ──
  Pong = "pong",
}

export enum WorkspaceNotificationSourceType {
  MeetingInvite = "meeting.invite",
  CallMissed = "call.missed",
  TaskAssigned = "task.assigned",
}

export interface CallStateUpdatePayload {
  is_muted?: boolean;
  is_camera_off?: boolean;
  is_screen_sharing?: boolean;
  is_hand_raised?: boolean;
}

export interface CallSignalPayload {
  call_id: string;
  from_email?: string;
  to_email?: string;
  signal_type: string;
  payload: unknown;
}

export interface ServerWorkflowPayload {
  id: string;
  team_id: string;
  name: string;
  description?: string;
  trigger_type: any;
  trigger_config?: Record<string, any>;
  actions?: any[];
  is_active: boolean;
  webhook_token?: string;
  run_count?: number;
  last_run_at?: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ServerWorkflowRunPayload {
  id: string;
  workflow_id: string;
  team_id: string;
  trigger_type: any;
  trigger_payload?: Record<string, any>;
  status: any;
  actions_executed?: any[];
  logs?: string;
  duration_ms?: number;
  executed_at: string;
}

export interface WorkspaceWSPayloadMap {
  [WorkspaceWSEvent.MessageAck]: { temp_id: string; message: ServerMessage };
  [WorkspaceWSEvent.MessageError]: { temp_id: string; error: string };
  [WorkspaceWSEvent.MessageCreated]: { message: ServerMessage; channel_id: string };
  [WorkspaceWSEvent.MessageUpdated]: { message: ServerMessage };
  [WorkspaceWSEvent.MessageDeleted]: { message_id: string } & ServerDeletion;
  [WorkspaceWSEvent.MessageRestored]: { message?: ServerMessage };
  [WorkspaceWSEvent.MessagePinned]: { message_id: string; pinned: boolean };
  [WorkspaceWSEvent.MessageUnpinned]: { message_id: string; pinned: boolean };
  [WorkspaceWSEvent.MessageAttachment]: { message_id: string; attachment: ServerAttachment };
  [WorkspaceWSEvent.MessageReactionAdded]: { message_id: string; emoji: string; user: string };
  [WorkspaceWSEvent.MessageReactionRemoved]: { message_id: string; emoji: string; user: string };

  [WorkspaceWSEvent.DMMessageAck]: { temp_id?: string; message?: ServerDMMessage };
  [WorkspaceWSEvent.DMMessageError]: { temp_id: string; error: string };
  [WorkspaceWSEvent.DMMessageCreated]: { message?: ServerDMMessage; conversation_id?: string };
  [WorkspaceWSEvent.DMMessageDeleted]: { message_id: string } & ServerDeletion;
  [WorkspaceWSEvent.DMMessageRestored]: { message?: ServerDMMessage };
  [WorkspaceWSEvent.DMMessageAttachment]: { conversation_id: string; message_id: string; attachment: ServerAttachment };

  [WorkspaceWSEvent.DMCreated]: Record<string, unknown>;
  [WorkspaceWSEvent.DMUpdated]: Record<string, unknown>;
  [WorkspaceWSEvent.DMMemberAdded]: Record<string, unknown>;
  [WorkspaceWSEvent.DMMemberRemoved]: Record<string, unknown>;
  [WorkspaceWSEvent.DMMemberRoleChanged]: Record<string, unknown>;

  [WorkspaceWSEvent.ConversationRead]: { conversation_id?: string; email?: string; read_at?: string };

  [WorkspaceWSEvent.ChannelCreated]: { channel?: ServerChannel; team_id?: string };
  [WorkspaceWSEvent.ChannelUpdated]: { channel?: ServerChannel; team_id?: string };
  [WorkspaceWSEvent.ChannelDeleted]: { channel_id: string };
  [WorkspaceWSEvent.ChannelPermissionsChanged]: { channel_id: string };

  [WorkspaceWSEvent.RoleCreated]: { team_id?: string };
  [WorkspaceWSEvent.RoleUpdated]: { team_id?: string };
  [WorkspaceWSEvent.RoleDeleted]: { team_id?: string };

  [WorkspaceWSEvent.MemberRoleChanged]: { email?: string };
  [WorkspaceWSEvent.MemberRoleAssigned]: { email?: string };
  [WorkspaceWSEvent.MemberTimeoutSet]: { id?: string; team_id?: string };
  [WorkspaceWSEvent.MemberTimeoutCleared]: { id?: string; team_id?: string };
  [WorkspaceWSEvent.MemberJoined]: Record<string, unknown>;
  [WorkspaceWSEvent.MemberRemoved]: Record<string, unknown>;
  [WorkspaceWSEvent.MemberStatusChanged]: { email: string; status: string; custom_status?: string };

  [WorkspaceWSEvent.TeamUpdated]: { team?: ServerTeam };
  [WorkspaceWSEvent.SubscribeDenied]: Record<string, unknown>;

  [WorkspaceWSEvent.TypingStart]: { channel_id: string; email: string; name: string; is_typing: boolean };
  [WorkspaceWSEvent.TypingStop]: { channel_id: string; email: string; name: string; is_typing: boolean };

  [WorkspaceWSEvent.CallStarted]: Record<string, unknown>;
  [WorkspaceWSEvent.CallEnded]: Record<string, unknown>;
  [WorkspaceWSEvent.CallJoined]: { call_id: string; participant?: ServerCallRoomParticipant };
  [WorkspaceWSEvent.CallLeft]: { call_id: string; user_email: string };
  [WorkspaceWSEvent.CallStateChanged]: { call_id: string; user_email: string; state?: CallStateUpdatePayload };
  [WorkspaceWSEvent.CallSignal]: CallSignalPayload;
  [WorkspaceWSEvent.CallMissed]: { call?: ServerCallRecord };

  [WorkspaceWSEvent.MeetingCreated]: { meeting?: ServerMeeting };
  [WorkspaceWSEvent.MeetingChannelLive]: { meeting?: ServerMeeting };
  [WorkspaceWSEvent.MeetingInvited]: { meeting?: ServerMeeting };
  [WorkspaceWSEvent.MeetingUpdated]: { meeting?: ServerMeeting };
  [WorkspaceWSEvent.MeetingDeleted]: { meeting_id: string };

  [WorkspaceWSEvent.TaskCreated]: { task?: ServerTask };
  [WorkspaceWSEvent.TaskAssigned]: { task?: ServerTask };
  [WorkspaceWSEvent.TaskUpdated]: { task?: ServerTask };
  [WorkspaceWSEvent.TaskDeleted]: { task_id: string };

  [WorkspaceWSEvent.FileUploaded]: { file?: ServerWorkspaceFile };
  [WorkspaceWSEvent.FileDeleted]: { file_id: string };

  [WorkspaceWSEvent.NotificationNew]: { notification?: ServerNotification };

  [WorkspaceWSEvent.WorkflowCreated]: { workflow?: ServerWorkflowPayload };
  [WorkspaceWSEvent.WorkflowUpdated]: { workflow?: ServerWorkflowPayload };
  [WorkspaceWSEvent.WorkflowDeleted]: { workflow_id: string };
  [WorkspaceWSEvent.WorkflowRun]: { run?: ServerWorkflowRunPayload };

  [WorkspaceWSEvent.VoiceJoined]: { channel_id: string; user_email: string; session?: { id?: string } };
  [WorkspaceWSEvent.VoiceLeft]: { channel_id: string; user_email: string };
  [WorkspaceWSEvent.VoiceSignal]: { channel_id: string; from_email: string; signal_type: string; payload: unknown };
  [WorkspaceWSEvent.VoiceMuteUpdate]: { channel_id: string; user_email: string; is_muted: boolean; is_deafened: boolean };

  [WorkspaceWSEvent.Pong]: Record<string, unknown>;
}

export type WorkspaceWSIncoming = {
  [E in WorkspaceWSEvent]: {
    event: E;
    channel?: string;
    team?: string;
    data: WorkspaceWSPayloadMap[E];
  };
}[WorkspaceWSEvent];
