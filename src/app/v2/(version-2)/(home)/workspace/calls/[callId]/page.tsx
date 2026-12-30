"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  MonitorUp,
  Hand,
  MessageSquare,
  Users,
  PhoneOff,
  Copy,
  Check,
  Maximize2,
  Minimize2,
  Shield,
  Send,
  ScreenShare,
  AlertCircle,
  Info,
  ClosedCaption,
  Edit3,
  LayoutGrid,
  Smile,
  FileText,
  MoreHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useChatStore } from "../../_lib/chat-store";
import { useWebRTCCall } from "../../_lib/use-webrtc-call";
import { formatMeetUrl, isValidUUID, meetingApi, toMeeting, workspaceApi } from "../../_lib/api";
import { meetingPhase } from "../../_lib/meet/meeting-state";
import {
  checkAndEndIfNoParticipantsLeft,
  completeMeeting,
  findMeetingForCall,
} from "../../_lib/meet/channel-meeting-lifecycle";
import LiveCallTile from "../../_components/LiveCallTile";
import WorkspaceErrorBoundary from "../../_components/WorkspaceErrorBoundary";
import PreJoinLobby from "../../_components/meet/prejoin/PreJoinLobby";
import TranscriptPanel from "../../_components/meet/transcript/TranscriptPanel";
import { useVideoEffects } from "../../_lib/meet/effects";
import { useMeetingPresence } from "../../_lib/meet/presence/use-meeting-presence";
import { useMeetTranscript } from "../../_lib/meet/transcription/use-meet-transcript";
import { useCallChat } from "../../_lib/meet/chat/use-call-chat";
import MeetDetailsDrawer from "../../_components/MeetDetailsDrawer";
import MeetHostControlsDrawer from "../../_components/MeetHostControlsDrawer";
import MeetCaptionsOverlay from "../../_components/MeetCaptionsOverlay";
import MeetWhiteboardDrawer from "../../_components/MeetWhiteboardDrawer";
import type { LiveCallParticipant } from "../../_lib/chat-types";

interface CallRoomPageProps {
  params: Promise<{ callId: string }>;
}

/** How often the lobby re-reads who is in the call (only while the tab is visible). */
const LOBBY_PRESENCE_POLL_MS = 15_000;
/** In the call: a safety net behind the WebSocket roster events. */
const IN_CALL_PRESENCE_POLL_MS = 30_000;

export default function CallRoomPage({ params }: CallRoomPageProps) {
  const { callId } = React.use(params);
  return (
    <WorkspaceErrorBoundary fallbackTitle="Unable to load Live Call Room">
      <LiveCallRoomContent callId={callId} />
    </WorkspaceErrorBoundary>
  );
}

function LiveCallRoomContent({ callId }: { callId: string }) {
  const router = useRouter();
  const {
    activeCallTitle,
    callParticipants,
    isMyCameraOn,
    isMyMicMuted,
    isMyScreenSharing,
    isMyHandRaised,
    leaveCall,
    startCall,
    currentUserId,
    meetings,
  } = useChatStore();

  // Find meeting if any (matched by UUID or meetingUrl containing callId)
  const matchedMeeting = findMeetingForCall(meetings, callId);
  const title = matchedMeeting?.title || activeCallTitle || `Meeting: ${callId}`;

  // Fetch meeting record on direct page load if not yet in store
  useEffect(() => {
    if (matchedMeeting || !isValidUUID(callId) || !currentUserId) return;
    workspaceApi
      .getMeeting(callId, currentUserId)
      .then((serverMeeting) => {
        const real = toMeeting(serverMeeting);
        useChatStore.setState((s) => ({
          meetings: s.meetings.some((m) => m.id === real.id) ? s.meetings : [real, ...s.meetings],
        }));
      })
      .catch(() => {});
  }, [callId, currentUserId, matchedMeeting]);

  // Pre-join lobby state
  const [isLobbyJoined, setIsLobbyJoined] = useState(false);
  const [hasLeft, setHasLeft] = useState(false);
  const joinedRef = useRef(false);
  const leavingRef = useRef(false);

  // Who the user is: the name they used last time, else their workspace display name, else the start of their email.
  // Editable in the lobby; the call room is only joined when they press "Join now" (not when this page loads).
  const members = useChatStore((s) => s.members);
  const defaultName =
    members.find((m) => m.email?.toLowerCase() === (currentUserId || "").toLowerCase())?.displayName ||
    (currentUserId ? currentUserId.split("@")[0] : "");
  const [displayName, setDisplayName] = useState("");
  const nameTouched = useRef(false);
  useEffect(() => {
    if (nameTouched.current || displayName) return;
    let remembered = "";
    try {
      remembered = window.localStorage.getItem("airsend.meet.display-name") || "";
    } catch {
      /* private mode */
    }
    const initial = remembered || defaultName;
    if (initial) setDisplayName(initial);
  }, [defaultName, displayName]);
  const changeDisplayName = (name: string) => {
    nameTouched.current = true;
    setDisplayName(name);
  };

  // WebRTC Media & Signaling Hook
  const {
    localVideoRef,
    localStream,
    setOutgoingVideoTrack,
    switchDevices,
    screenVideoRef,
    remoteStreams,
    mediaError,
    toggleCamera,
    toggleMic,
    toggleScreenShare,
    toggleHandRaise,
  } = useWebRTCCall({
    callId,
    userEmail: currentUserId || "",
  });
  // Phone browsers can't share a screen (no getDisplayMedia): the "More" menu leaves it out there
  const canShareScreen = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getDisplayMedia;

  // Duration timer
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  useEffect(() => {
    if (!isLobbyJoined) return;
    const timer = setInterval(() => {
      setSecondsElapsed((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isLobbyJoined]);

  // Background effects (blur / picture): the processed video is previewed in the lobby, shown in the self tile and SENT to the
  // other participants in place of the raw camera track.
  const effects = useVideoEffects({ stream: localStream, cameraOn: isMyCameraOn });
  useEffect(() => {
    const out = effects.outputStream;
    const processed = out && out !== localStream ? (out.getVideoTracks()[0] ?? null) : null;
    setOutgoingVideoTrack(processed);
    const el = localVideoRef.current;
    if (el && (out ?? localStream) && el.srcObject !== (out ?? localStream)) el.srcObject = out ?? localStream;
  }, [effects.outputStream, localStream, setOutgoingVideoTrack, localVideoRef, isLobbyJoined]);

  // Who is really in the call (the ../meeting server + the workspace call room), polled in lobby AND in call. In the
  // call the WebSocket roster events trigger a re-read, so the poll there is only a safety net.
  const presence = useMeetingPresence({
    roomId: callId,
    selfEmail: currentUserId || "",
    selfName: displayName,
    enabled: !hasLeft,
    pollMs: isLobbyJoined ? IN_CALL_PRESENCE_POLL_MS : LOBBY_PRESENCE_POLL_MS,
  });

  // Camera / microphone pickers
  const [videoDeviceId, setVideoDeviceId] = useState<string | undefined>();
  const [audioDeviceId, setAudioDeviceId] = useState<string | undefined>();
  const [deviceError, setDeviceError] = useState<string | null>(null);
  const changeDevices = useCallback(
    async (next: { video?: string; audio?: string }) => {
      const video = next.video ?? videoDeviceId;
      const audio = next.audio ?? audioDeviceId;
      try {
        await switchDevices({ videoDeviceId: video, audioDeviceId: audio });
        setVideoDeviceId(video);
        setAudioDeviceId(audio);
        setDeviceError(null);
      } catch (err) {
        setDeviceError(err instanceof Error ? err.message : "Could not switch to that device");
      }
    },
    [switchDevices, videoDeviceId, audioDeviceId]
  );

  // Reactions state & animation
  const REACTION_EMOJIS = ["👍", "🎉", "❤️", "😂", "😮", "😢", "🙏", "👏"] as const;
  const [floatingReactions, setFloatingReactions] = useState<{ id: string; emoji: string; left: number }[]>([]);
  const [showReactionsMenu, setShowReactionsMenu] = useState(false);

  const handleTriggerReaction = (emoji: string) => {
    const id = `react-${Date.now()}-${Math.random()}`;
    const left = Math.floor(Math.random() * 60) + 20;
    setFloatingReactions((prev) => [...prev, { id, emoji, left }]);
    setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== id));
    }, 2400);
    setShowReactionsMenu(false);
  };

  const formatTimer = (totalSeconds: number) => {
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    if (hrs > 0) {
      return `${hrs.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
    }
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // UI state
  type DrawerType = "chat" | "participants" | "details" | "host" | "notes" | "transcript" | null;
  const [activeDrawer, setActiveDrawer] = useState<DrawerType>(null);
  const [showCaptions, setShowCaptions] = useState(false);
  const [layoutMode, setLayoutMode] = useState<"grid" | "spotlight" | "sidebar">("grid");
  const [copied, setCopied] = useState(false);
  // Fullscreen: the call covers the whole window (app sidebar and header included) and, where the browser allows it, the
  // page goes fullscreen too. The page, not the call: menus and dialogs render outside the call and would be hidden.
  // iPhones have no fullscreen API, so there the call just covers the window.
  const [isFullscreen, setIsFullscreen] = useState(false);
  const usingFullscreenApi = useRef(false);
  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      setIsFullscreen(false);
      if (usingFullscreenApi.current && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      usingFullscreenApi.current = false;
      return;
    }
    setIsFullscreen(true);
    const root = document.documentElement;
    if (root.requestFullscreen) {
      root
        .requestFullscreen()
        .then(() => {
          usingFullscreenApi.current = true;
        })
        .catch(() => {});
    }
  }, [isFullscreen]);
  useEffect(() => {
    // Leaving browser fullscreen (Esc, the system back gesture) leaves the call's fullscreen too
    const onChange = () => {
      if (!document.fullscreenElement && usingFullscreenApi.current) {
        usingFullscreenApi.current = false;
        setIsFullscreen(false);
      }
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      if (usingFullscreenApi.current && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    };
  }, []);
  const [spotlightId, setSpotlightId] = useState<string | null>(null);

  // In-call chat: real messages to everyone in the call (see _lib/meet/chat/use-call-chat.ts)
  const [inputMessage, setInputMessage] = useState("");

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(formatMeetUrl(callId));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Build current live roster (merged from store WS roster + meeting presence polling, excluding self cleanly)
  const selfEmailLower = (currentUserId || "").trim().toLowerCase();
  const selfParticipant: LiveCallParticipant = {
    id: currentUserId || "self",
    name: displayName.trim() || "You",
    email: currentUserId || "",
    isAudioMuted: isMyMicMuted,
    isVideoOff: !isMyCameraOn,
    isScreenSharing: isMyScreenSharing,
    isHandRaised: isMyHandRaised,
    isSpeaking: !isMyMicMuted,
    role:
      matchedMeeting?.organizerId && matchedMeeting.organizerId.toLowerCase() === selfEmailLower
        ? "host"
        : "attendee",
  };

  const remoteMap = new Map<string, LiveCallParticipant>();
  for (const p of callParticipants) {
    const emailKey = (p.email || "").trim().toLowerCase();
    if (p.id === selfParticipant.id || (selfEmailLower && emailKey === selfEmailLower)) continue;
    remoteMap.set(emailKey || p.id, p);
  }
  for (const p of presence.participants) {
    if (p.isSelf) continue;
    const emailKey = (p.email || p.id || "").trim().toLowerCase();
    if (selfEmailLower && emailKey === selfEmailLower) continue;
    if (!remoteMap.has(emailKey)) {
      remoteMap.set(emailKey, {
        id: p.id,
        name: p.name,
        email: p.email || p.id,
        isAudioMuted: p.micMuted ?? false,
        isVideoOff: p.cameraOff ?? true,
        isScreenSharing: false,
        isHandRaised: false,
        isSpeaking: false,
        role: p.isHost ? "host" : "attendee",
      });
    }
  }
  const otherParticipants = Array.from(remoteMap.values());
  const allParticipants = [selfParticipant, ...otherParticipants];

  // Keep latest values in refs for unmount & tab-close cleanup
  const otherCountRef = useRef(0);
  otherCountRef.current = otherParticipants.length;
  const secondsElapsedRef = useRef(0);
  secondsElapsedRef.current = secondsElapsed;
  const matchedMeetingRef = useRef(matchedMeeting);
  matchedMeetingRef.current = matchedMeeting;
  const displayNameRef = useRef(displayName);
  displayNameRef.current = displayName;
  const currentUserIdRef = useRef(currentUserId);
  currentUserIdRef.current = currentUserId;

  const exitDestination = matchedMeeting?.channelId
    ? `/v2/workspace/c/${matchedMeeting.channelId}`
    : "/v2/workspace/calls";

  const performLeaveCall = async (endForEveryone = false) => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setHasLeft(true);

    const email = currentUserIdRef.current || "";
    const actorName = displayNameRef.current.trim() || defaultName || "Participant";
    const meeting = matchedMeetingRef.current;

    if (isValidUUID(callId) && email) {
      await workspaceApi.leaveCallRoom(callId, email).catch(() => {});
    }
    leaveCall();

    if (endForEveryone && meeting && meetingPhase(meeting) !== "ended") {
      await completeMeeting(meeting, {
        endedByName: actorName,
        detail: `Ended by ${actorName}`,
        email,
        durationSeconds: secondsElapsedRef.current,
      });
    } else {
      await checkAndEndIfNoParticipantsLeft({
        callId,
        selfEmail: email,
        endedByName: actorName,
        localOtherCount: otherCountRef.current,
        matchedMeeting: meeting,
        durationSeconds: secondsElapsedRef.current,
      });
    }

    router.push(exitDestination);
  };

  const handleLeaveCall = () => {
    void performLeaveCall(false);
  };

  // Tab close / reload (pagehide) -> send keepalive leave & end meeting if last participant
  useEffect(() => {
    const onPageHide = () => {
      if (!joinedRef.current || leavingRef.current) return;
      leavingRef.current = true;
      const email = currentUserIdRef.current || "";
      const actorName = displayNameRef.current.trim() || "Participant";
      const meeting = matchedMeetingRef.current;

      if (isValidUUID(callId) && email) {
        workspaceApi.leaveCallRoom(callId, email, { keepalive: true }).catch(() => {});
      }
      if (otherCountRef.current === 0 && meeting && meetingPhase(meeting) !== "ended") {
        void completeMeeting(meeting, {
          endedByName: actorName,
          detail: "Last participant left",
          email,
          keepalive: true,
          durationSeconds: secondsElapsedRef.current,
        });
      }
    };
    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, [callId]);

  // Leaving via browser Back or route change while joined -> leave call & end meeting if last participant
  useEffect(() => {
    return () => {
      if (!joinedRef.current || leavingRef.current) return;
      leavingRef.current = true;
      const email = currentUserIdRef.current || "";
      const actorName = displayNameRef.current.trim() || "Participant";
      const meeting = matchedMeetingRef.current;
      leaveCall();
      void checkAndEndIfNoParticipantsLeft({
        callId,
        selfEmail: email,
        endedByName: actorName,
        localOtherCount: otherCountRef.current,
        matchedMeeting: meeting,
        durationSeconds: secondsElapsedRef.current,
      });
    };
  }, [callId, leaveCall]);

  // Screen share presenter if someone is sharing
  const screenSharer = allParticipants.find((p) => p.isScreenSharing);

  // Live speech-to-text (browser Web Speech API) + the other participants' captions: one recogniser for the captions bar and
  // the transcript pane. Only listens while one of them is open.
  const transcript = useMeetTranscript({
    enabled: isLobbyJoined && (showCaptions || activeDrawer === "transcript"),
    callId,
    selfEmail: currentUserId || "",
    selfName: displayName.trim() || "You",
    micMuted: isMyMicMuted,
    peers: allParticipants.filter((p) => p.id !== selfParticipant.id),
  });

  const chat = useCallChat({
    callId,
    selfEmail: currentUserId || "",
    selfName: displayName.trim() || "You",
    peers: allParticipants.filter((p) => p.id !== selfParticipant.id),
    enabled: isLobbyJoined,
  });
  const { markRead } = chat;
  useEffect(() => {
    if (activeDrawer === "chat") markRead();
  }, [activeDrawer, chat.messages.length, markRead]);

  const handleSendMessage = () => {
    if (!inputMessage.trim()) return;
    chat.send(inputMessage);
    setInputMessage("");
  };

  // Pre-join (green room): real roster and organizer, camera effects, devices and the user's own name.
  if (!isLobbyJoined) {
    return (
      <PreJoinLobby
        roomId={callId}
        title={title}
        displayName={displayName}
        onDisplayNameChange={changeDisplayName}
        previewStream={effects.outputStream ?? localStream}
        micStream={localStream}
        cameraOn={isMyCameraOn}
        micMuted={isMyMicMuted}
        onToggleCamera={toggleCamera}
        onToggleMic={toggleMic}
        effects={effects}
        presence={presence}
        devices={{
          videoDeviceId,
          audioDeviceId,
          onVideoDeviceChange: (id) => void changeDevices({ video: id }),
          onAudioDeviceChange: (id) => void changeDevices({ audio: id }),
        }}
        mediaError={deviceError ?? mediaError}
        onBack={async () => {
          setHasLeft(true);
          if (
            matchedMeeting &&
            matchedMeeting.status === "live" &&
            presence.count === 0 &&
            matchedMeeting.organizerId?.toLowerCase() === selfEmailLower
          ) {
            await completeMeeting(matchedMeeting, {
              endedByName: displayName.trim() || matchedMeeting.organizerName,
              detail: "Cancelled before joining",
              email: currentUserId || "",
              durationSeconds: 0,
            });
          }
          router.push(exitDestination);
        }}
        onJoin={({ audio, present }) => {
          const name = displayName.trim();
          try {
            window.localStorage.setItem("airsend.meet.display-name", name);
          } catch {
            /* private mode */
          }
          joinedRef.current = true;
          setIsLobbyJoined(true);
          // Only now does the user appear in the call room (and to everyone else).
          startCall(callId, title, name);
          meetingApi
            .mintToken(callId, currentUserId || undefined, undefined, name)
            .then((res) => console.log("[MeetBackend] Token minted:", res.role))
            .catch((err) => console.warn("[MeetBackend] Dedicated meet server unavailable, peer fallback active:", err.message));
          if (audio === "none" && !isMyMicMuted) toggleMic();
          if (present) toggleScreenShare();
        }}
      />
    );
  }

  const toggleDrawer = (type: DrawerType) => {
    setActiveDrawer((prev) => (prev === type ? null : type));
  };

  return (
    <div
      className={`flex w-full flex-1 flex-col overflow-hidden bg-slate-950 text-slate-100 select-none ${
        isFullscreen ? "fixed inset-0 z-50 h-[100dvh]" : "relative h-full"
      }`}
    >
      {/* ── Top Bar ── */}
      <div className="flex h-13 shrink-0 items-center justify-between border-b border-slate-800/80 bg-slate-900/60 px-4 backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="space-y-0.5">
            <h2 className="text-xs sm:text-sm font-semibold truncate max-w-[200px] sm:max-w-md text-white">
              {title}
            </h2>
            <div className="flex items-center gap-2 text-[11px] text-slate-400">
              <span className="font-mono text-emerald-400">{formatTimer(secondsElapsed)}</span>
              <span>•</span>
              <span className="font-mono text-slate-300">{callId}</span>
              <span>•</span>
              <span>{allParticipants.length} in call</span>
              {mediaError && (
                <span className="text-amber-400 flex items-center gap-1">
                  <AlertCircle className="size-3" /> (Camera / Mic unavailable)
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Layout switcher */}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setLayoutMode((prev) => (prev === "grid" ? "spotlight" : prev === "spotlight" ? "sidebar" : "grid"))}
            className="h-8 gap-1 text-xs text-slate-300 hover:bg-slate-800 hover:text-white hidden sm:flex"
            title="Switch Video Layout (Grid / Spotlight / Sidebar)"
          >
            <LayoutGrid className="size-3.5" />
            <span className="capitalize">{layoutMode}</span>
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={handleCopyLink}
            className="h-8 gap-1.5 text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            {copied ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
            <span className="hidden sm:inline">{copied ? "Copied" : "meet.airsend.in"}</span>
          </Button>

          <Button
            size="icon"
            variant="ghost"
            onClick={toggleFullscreen}
            className="size-8 text-slate-300 hover:bg-slate-800"
            title={isFullscreen ? "Exit full screen" : "Full screen"}
            aria-label={isFullscreen ? "Exit full screen" : "Full screen"}
          >
            {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
          </Button>
        </div>
      </div>

      {/* ── Main Stage (Video Tiles Grid & Presentation View) ── */}
      <div className="relative flex flex-1 overflow-hidden">
        <div className="flex flex-1 flex-col p-3 sm:p-4 overflow-y-auto justify-center">
          {screenSharer ? (
            /* Spotlight Presentation Layout */
            <div className="flex flex-col lg:flex-row gap-3 h-full max-h-full items-stretch">
              {/* Primary Screen Share Feed */}
              <div className="relative flex flex-1 flex-col justify-center items-center rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden min-h-[300px]">
                {screenSharer.id === selfParticipant.id ? (
                  <video
                    ref={screenVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="size-full object-contain"
                  />
                ) : remoteStreams.get(screenSharer.email) ? (
                  <video
                    ref={(el) => {
                      if (el && remoteStreams.get(screenSharer.email)) {
                        el.srcObject = remoteStreams.get(screenSharer.email)!;
                      }
                    }}
                    autoPlay
                    playsInline
                    className="size-full object-contain"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center p-8 text-center">
                    <div className="flex size-16 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-400 mb-3 border border-blue-500/30">
                      <ScreenShare className="size-8 animate-pulse" />
                    </div>
                    <h3 className="text-sm font-semibold text-white">
                      {screenSharer.name}&apos;s Screen is Live
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Presenting high-resolution screen share to all meeting participants
                    </p>
                  </div>
                )}
                <div className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-slate-950/80 px-3 py-1 border border-slate-800">
                  <ScreenShare className="size-3.5 text-blue-400" />
                  <span className="text-xs font-medium text-slate-200">
                    {screenSharer.name}&apos;s Presentation
                  </span>
                </div>
              </div>

              {/* Sidebar Roster Video Tiles */}
              <div className="flex lg:flex-col gap-3 shrink-0 overflow-x-auto lg:overflow-y-auto lg:w-72">
                {allParticipants.map((participant) => (
                  <div key={participant.id} className="min-w-[180px] lg:min-w-0 aspect-video">
                    <LiveCallTile
                      participant={participant}
                      isSelf={participant.id === selfParticipant.id}
                      videoRef={participant.id === selfParticipant.id ? localVideoRef : undefined}
                      stream={remoteStreams.get(participant.email)}
                      isSpotlight={false}
                      onSpotlight={() => setSpotlightId(spotlightId === participant.id ? null : participant.id)}
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* Adaptive Grid Layout */
            <div
              className={`grid gap-3 sm:gap-4 h-full max-h-full items-center justify-center ${
                allParticipants.length === 1
                  ? "grid-cols-1 max-w-4xl mx-auto w-full"
                  : allParticipants.length === 2
                    ? "grid-cols-1 sm:grid-cols-2 max-w-5xl mx-auto w-full"
                    : allParticipants.length <= 4
                      ? "grid-cols-2 max-w-6xl mx-auto w-full"
                      : "grid-cols-2 md:grid-cols-3 xl:grid-cols-4 w-full"
              }`}
            >
              {allParticipants.map((participant) => (
                <div
                  key={participant.id}
                  className={`w-full aspect-video transition-all ${
                    spotlightId === participant.id
                      ? "col-span-full row-span-2 h-full z-10"
                      : ""
                  }`}
                >
                  <LiveCallTile
                    participant={participant}
                    isSelf={participant.id === selfParticipant.id}
                    videoRef={participant.id === selfParticipant.id ? localVideoRef : undefined}
                    stream={remoteStreams.get(participant.email)}
                    isSpotlight={spotlightId === participant.id}
                    onSpotlight={() => setSpotlightId(spotlightId === participant.id ? null : participant.id)}
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Floating Emojis Overlay ── */}
        <div className="pointer-events-none absolute inset-0 z-40 overflow-hidden">
          {floatingReactions.map((r) => (
            <div
              key={r.id}
              className="absolute bottom-16 text-3xl sm:text-4xl select-none transition-all"
              style={{
                left: `${r.left}%`,
                animation: "floatUpAndFade 2.2s forwards ease-in-out",
              }}
            >
              {r.emoji}
            </div>
          ))}
        </div>

        {/* ── Live Captions Overlay ── */}
        {showCaptions && (
          <MeetCaptionsOverlay onClose={() => setShowCaptions(false)} transcript={transcript} />
        )}

        {/* ── Side Drawers ── */}
        {activeDrawer === "details" && (
          <MeetDetailsDrawer
            callId={callId}
            title={title}
            onClose={() => setActiveDrawer(null)}
          />
        )}

        {activeDrawer === "host" && (
          <MeetHostControlsDrawer
            onClose={() => setActiveDrawer(null)}
            onMuteAll={() => {
              // Mute all other participants
            }}
            onEndMeeting={() => void performLeaveCall(true)}
          />
        )}

        {activeDrawer === "notes" && (
          <MeetWhiteboardDrawer callId={callId} onClose={() => setActiveDrawer(null)} />
        )}

        {activeDrawer === "transcript" && (
          <div className="absolute inset-y-0 right-0 flex h-full w-full sm:w-96 xl:static flex-col border-l border-slate-800 bg-slate-900/95 backdrop-blur text-slate-100 z-30 shadow-2xl">
            <TranscriptPanel transcript={transcript} title={title} onClose={() => setActiveDrawer(null)} />
          </div>
        )}

        {activeDrawer === "chat" && (
          <div className="absolute inset-y-0 right-0 flex h-full w-full sm:w-96 xl:static flex-col border-l border-slate-800 bg-slate-900/95 backdrop-blur text-slate-100 z-30 shadow-2xl">
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-800 px-4">
              <h3 className="text-sm font-semibold text-white">In-call messages</h3>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setActiveDrawer(null)}
                className="size-8 text-slate-400 hover:text-white"
              >
                ✕
              </Button>
            </div>
            {chat.status !== "sharing" && (
              <p className="border-b border-slate-800 bg-amber-500/10 px-4 py-2 text-[11px] text-amber-300">
                {chat.status === "local"
                  ? "Messages are only visible to you in this meeting type."
                  : "This server cannot deliver chat yet, so only you can see your messages."}
              </p>
            )}
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-3">
                {chat.messages.length === 0 && (
                  <p className="pt-6 text-center text-xs text-slate-500">No messages yet. Say hello to everyone.</p>
                )}
                {chat.messages.map((msg) => (
                  <div key={msg.id} className="rounded-xl bg-slate-950/70 p-3 border border-slate-800/80">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-xs text-blue-400">{msg.isSelf ? "You" : msg.sender}</span>
                      <span className="text-[10px] text-slate-500">
                        {new Date(msg.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap break-words">{msg.text}</p>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <div className="border-t border-slate-800 p-3 flex gap-2">
              <Input
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
                placeholder="Send a message to everyone..."
                className="bg-slate-950 border-slate-800 text-xs h-9 text-white focus-visible:ring-blue-500"
              />
              <Button size="icon" onClick={handleSendMessage} className="size-9 bg-blue-600 hover:bg-blue-700 text-white shrink-0">
                <Send className="size-4" />
              </Button>
            </div>
          </div>
        )}

        {activeDrawer === "participants" && (
          <div className="absolute inset-y-0 right-0 flex h-full w-full sm:w-96 xl:static flex-col border-l border-slate-800 bg-slate-900/95 backdrop-blur text-slate-100 z-30 shadow-2xl">
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-800 px-4">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-white">People</h3>
                <Badge variant="outline" className="border-slate-700 text-[10px] text-slate-300">
                  {allParticipants.length}
                </Badge>
              </div>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setActiveDrawer(null)}
                className="size-8 text-slate-400 hover:text-white"
              >
                ✕
              </Button>
            </div>
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-2">
                {allParticipants.map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded-xl bg-slate-950/60 p-2.5 border border-slate-800/80">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar className="size-8">
                        <AvatarFallback className="bg-slate-800 text-xs text-slate-300 font-bold">
                          {p.name.split(" ").map((n) => n[0]).join("")}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <span className="text-xs font-medium text-slate-200 block truncate">
                          {p.name} {p.id === selfParticipant.id ? "(You)" : ""}
                        </span>
                        <span className="text-[10px] text-slate-400 capitalize">{p.role}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {p.isAudioMuted ? (
                        <MicOff className="size-3.5 text-red-400" />
                      ) : (
                        <Mic className="size-3.5 text-emerald-400" />
                      )}
                      {p.isVideoOff ? (
                        <VideoOff className="size-3.5 text-red-400" />
                      ) : (
                        <Video className="size-3.5 text-blue-400" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        )}
      </div>

      {/* ── Fixed Bottom Controls Bar ── */}
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-t border-slate-800/80 bg-slate-900/80 px-2 sm:px-4 md:px-6 backdrop-blur">
        {/* Left: Meeting Details Trigger & Code */}
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => toggleDrawer("details")}
            className={`h-9 px-2.5 gap-2 rounded-xl border transition-all ${
              activeDrawer === "details"
                ? "border-blue-500 bg-blue-500/20 text-blue-400"
                : "border-transparent text-slate-400 hover:bg-slate-800 hover:text-white"
            }`}
            title="Meeting Details"
          >
            <Info className="size-4" />
            <span className="hidden xl:inline font-mono">{callId}</span>
          </Button>
        </div>

        {/* Center: Action Buttons */}
        {/* Below xl the less used actions are in "More": eleven round buttons don't fit next to the sidebar */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3 mx-auto">
          {/* Mic Button */}
          <Button
            size="icon"
            variant="outline"
            onClick={toggleMic}
            className={`size-10 rounded-full border transition-all ${
              isMyMicMuted
                ? "bg-red-500/20 border-red-500 text-red-400 hover:bg-red-500/30"
                : "bg-slate-800 border-slate-700 text-white hover:bg-slate-700"
            }`}
            title={isMyMicMuted ? "Unmute Microphone" : "Mute Microphone"}
          >
            {isMyMicMuted ? <MicOff className="size-4" /> : <Mic className="size-4" />}
          </Button>

          {/* Camera Button */}
          <Button
            size="icon"
            variant="outline"
            onClick={toggleCamera}
            className={`size-10 rounded-full border transition-all ${
              !isMyCameraOn
                ? "bg-red-500/20 border-red-500 text-red-400 hover:bg-red-500/30"
                : "bg-slate-800 border-slate-700 text-white hover:bg-slate-700"
            }`}
            title={isMyCameraOn ? "Turn Camera Off" : "Turn Camera On"}
          >
            {isMyCameraOn ? <Video className="size-4" /> : <VideoOff className="size-4" />}
          </Button>

          {/* Live Captions Button */}
          <Button
            size="icon"
            variant="outline"
            onClick={() => setShowCaptions(!showCaptions)}
            className={`hidden xl:inline-flex size-10 rounded-full border transition-all ${
              showCaptions
                ? "bg-blue-600 border-blue-500 text-white"
                : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"
            }`}
            title={showCaptions ? "Turn Off Captions" : "Turn On Captions"}
          >
            <ClosedCaption className="size-4" />
          </Button>

          {/* Screen Share Button */}
          <Button
            size="icon"
            variant="outline"
            onClick={toggleScreenShare}
            className={`hidden xl:inline-flex size-10 rounded-full border transition-all ${
              isMyScreenSharing
                ? "bg-blue-600 border-blue-500 text-white"
                : "bg-slate-800 border-slate-700 text-white hover:bg-slate-700"
            }`}
            title="Share / Stop Screen"
          >
            <MonitorUp className="size-4" />
          </Button>

          {/* Raise Hand Button */}
          <Button
            size="icon"
            variant="outline"
            onClick={toggleHandRaise}
            className={`hidden xl:inline-flex size-10 rounded-full border transition-all ${
              isMyHandRaised
                ? "bg-amber-500 border-amber-400 text-slate-950 font-bold"
                : "bg-slate-800 border-slate-700 text-white hover:bg-slate-700"
            }`}
            title="Raise / Lower Hand"
          >
            <Hand className="size-4" />
          </Button>

          {/* Emoji Reactions Button & Menu */}
          <div className="relative hidden xl:block">
            <Button
              size="icon"
              variant="outline"
              onClick={() => setShowReactionsMenu(!showReactionsMenu)}
              className={`size-10 rounded-full border transition-all ${
                showReactionsMenu
                  ? "bg-blue-600 border-blue-500 text-white"
                  : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white"
              }`}
              title="Send a reaction (Emoji)"
            >
              <Smile className="size-4" />
            </Button>

            {showReactionsMenu && (
              <div className="absolute bottom-14 left-1/2 -translate-x-1/2 flex items-center gap-1 p-1.5 rounded-full bg-slate-900/95 border border-slate-700 shadow-2xl backdrop-blur-md z-50">
                {REACTION_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleTriggerReaction(emoji)}
                    className="size-8 flex items-center justify-center text-lg hover:scale-125 hover:bg-slate-800 rounded-full transition-all duration-150"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Whiteboard / Notes Button */}
          <Button
            size="icon"
            variant="outline"
            onClick={() => toggleDrawer("notes")}
            className={`hidden xl:inline-flex size-10 rounded-full border transition-all ${
              activeDrawer === "notes"
                ? "bg-emerald-600/30 border-emerald-500 text-emerald-400"
                : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"
            }`}
            title="Meeting Notes & Whiteboard"
          >
            <Edit3 className="size-4" />
          </Button>

          {/* Live transcript (speech-to-text) */}
          <Button
            size="icon"
            variant="outline"
            onClick={() => toggleDrawer("transcript")}
            className={`hidden xl:inline-flex size-10 rounded-full border transition-all ${
              activeDrawer === "transcript"
                ? "bg-blue-600/30 border-blue-500 text-blue-300"
                : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"
            }`}
            title="Live transcript"
          >
            <FileText className="size-4" />
          </Button>

          {/* Chat Toggle Button */}
          <Button
            size="icon"
            variant="outline"
            onClick={() => toggleDrawer("chat")}
            className={`relative size-10 rounded-full border transition-all ${
              activeDrawer === "chat"
                ? "bg-blue-600/30 border-blue-500 text-blue-400"
                : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white"
            }`}
            title="In-Call Chat"
          >
            <MessageSquare className="size-4" />
            {chat.unread > 0 && activeDrawer !== "chat" && (
              <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-medium text-white">
                {chat.unread > 9 ? "9+" : chat.unread}
              </span>
            )}
          </Button>

          {/* Participants Toggle Button */}
          <Button
            size="icon"
            variant="outline"
            onClick={() => toggleDrawer("participants")}
            className={`size-10 rounded-full border transition-all ${
              activeDrawer === "participants"
                ? "bg-blue-600/30 border-blue-500 text-blue-400"
                : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white"
            }`}
            title="Participants List"
          >
            <Users className="size-4" />
          </Button>

          {/* Host Controls Button */}
          <Button
            size="icon"
            variant="outline"
            onClick={() => toggleDrawer("host")}
            className={`hidden xl:inline-flex size-10 rounded-full border transition-all ${
              activeDrawer === "host"
                ? "bg-blue-600/30 border-blue-500 text-blue-400"
                : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"
            }`}
            title="Host Controls"
          >
            <Shield className="size-4" />
          </Button>

          {/* Below xl: the actions hidden above */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="icon"
                variant="outline"
                className="size-10 shrink-0 rounded-full border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 xl:hidden"
                title="More actions"
                aria-label="More actions"
              >
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="end" className="w-56">
              <div className="flex items-center justify-between gap-0.5 px-1 py-1" aria-label="Send a reaction">
                {REACTION_EMOJIS.map((emoji) => (
                  <DropdownMenuItem
                    key={emoji}
                    onSelect={() => handleTriggerReaction(emoji)}
                    className="size-8 justify-center p-0 text-lg"
                  >
                    {emoji}
                  </DropdownMenuItem>
                ))}
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={toggleHandRaise}>
                <Hand className="mr-2 size-4" />
                {isMyHandRaised ? "Lower hand" : "Raise hand"}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setShowCaptions(!showCaptions)}>
                <ClosedCaption className="mr-2 size-4" />
                {showCaptions ? "Turn off captions" : "Turn on captions"}
              </DropdownMenuItem>
              {canShareScreen && (
                <DropdownMenuItem onSelect={toggleScreenShare}>
                  <MonitorUp className="mr-2 size-4" />
                  {isMyScreenSharing ? "Stop sharing" : "Share screen"}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => toggleDrawer("notes")}>
                <Edit3 className="mr-2 size-4" />
                Notes &amp; whiteboard
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => toggleDrawer("transcript")}>
                <FileText className="mr-2 size-4" />
                Live transcript
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => toggleDrawer("host")}>
                <Shield className="mr-2 size-4" />
                Host controls
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* End Call Button */}
          <Button
            size="icon"
            onClick={handleLeaveCall}
            className="size-11 shrink-0 rounded-full bg-red-600 text-white hover:bg-red-700 shadow-lg shadow-red-600/30 ml-1 sm:ml-4"
            title="Leave / Hang Up Call"
          >
            <PhoneOff className="size-5" />
          </Button>
        </div>

        {/* Right: Security info */}
        <div className="hidden lg:flex items-center gap-1.5 text-xs text-slate-500">
          <Shield className="size-3.5 text-emerald-400" />
          <span>Encrypted</span>
        </div>
      </div>

      <style jsx global>{`
        @keyframes floatUpAndFade {
          0% {
            transform: translateY(0) scale(0.6);
            opacity: 0;
          }
          15% {
            opacity: 1;
            transform: translateY(-20px) scale(1.2);
          }
          80% {
            opacity: 0.9;
            transform: translateY(-160px) scale(1);
          }
          100% {
            transform: translateY(-220px) scale(0.8);
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
}
