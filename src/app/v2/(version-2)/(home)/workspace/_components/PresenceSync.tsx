"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAppSelector } from "@/store/hooks";
import { useUpcomingEvents } from "../../calender/_lib/use-upcoming-events";
import { usePhone } from "../phone/_lib/phone-context";
import { useChatStore } from "../_lib/chat-store";
import type { PresenceStatus } from "../_lib/chat-types";
import { workspaceApi } from "../_lib/api";
import { getActiveOutOfOfficeStatus, isAutoStatus } from "../_lib/presence";
import { useSettingsStore } from "@/store/settings";
import { appSocket } from "@/lib/sockets/socket";
import { SocketEventConstants } from "@/lib/sockets/socket-constants";
import { API } from "@/lib/api/handler";

const PUBLISH_DELAY_MS = 1200;
const IN_CALL_PHASES = new Set(["starting", "dialing", "connected"]);

function useInCalendarMeeting(email: string): boolean {
  const events = useUpcomingEvents({ limit: 6, horizonDays: 1 });
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  const me = email.toLowerCase();
  return events.some((event) => {
    if (event.start.getTime() > now || event.end.getTime() <= now) return false;
    const mine = event.attendees?.find((attendee) => attendee.email?.toLowerCase() === me);
    return !mine || mine.status?.toUpperCase() !== "DECLINED";
  });
}

export function resolvePresence(manual: PresenceStatus, inCall: boolean, inMeeting: boolean): PresenceStatus {
  if (manual === "dnd" || manual === "offline") return manual;
  if (inCall) return "in_call";
  if (inMeeting) return "in_meeting";
  return manual;
}

export default function PresenceSync({ enabled }: { enabled: boolean }) {
  const email = useAppSelector((s) => s.accounts?.currAccount?.email) ?? "";
  const phone = usePhone();
  const manual = useChatStore((s) => s.myStatus);
  const custom = useChatStore((s) => s.myCustomStatus);
  const storeTeams = useChatStore((s) => s.teams);
  const hydrate = useChatStore((s) => s.hydrateManualPresence);
  const setEffective = useChatStore((s) => s.setEffectiveStatus);
  const setOooStatus = useChatStore((s) => s.setOooStatus);
  // A meeting or call joined in Workspace, from Join now until they leave
  const inWorkspaceCall = useChatStore((s) => Boolean(s.activeCallId));
  const vacationSender = useSettingsStore((s) => s.settings?.vacationSender);
  const [fetchedTeamIds, setFetchedTeamIds] = useState<string[]>([]);
  const [oooTick, setOooTick] = useState(() => Date.now());
  const lastPublished = useRef("");

  useEffect(() => {
    const id = setInterval(() => setOooTick(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const oooStatus = useMemo(
    () => getActiveOutOfOfficeStatus(vacationSender, oooTick),
    [vacationSender, oooTick],
  );
  const effectiveCustom = oooStatus || custom;

  useEffect(() => {
    setOooStatus(oooStatus);
  }, [oooStatus, setOooStatus]);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const [caldevStatus, setCaldevStatus] = useState<string>("online");

  useEffect(() => {
    if (!enabled || !email) return;
    let cancelled = false;
    API.getCaldevPresence()
      .then(({ data }) => {
        if (!cancelled && data?.success && data.result?.status) {
          setCaldevStatus(String(data.result.status).toLowerCase());
        }
      })
      .catch(() => undefined);

    const onCaldevPresence = (payload: { email?: string; status?: string }) => {
      if (!payload?.email || payload.email.toLowerCase() === email.toLowerCase()) {
        setCaldevStatus(String(payload?.status || "online").toLowerCase());
      }
    };
    appSocket.on(SocketEventConstants.CALDEV_PRESENCE, onCaldevPresence);
    return () => {
      cancelled = true;
      appSocket.off(SocketEventConstants.CALDEV_PRESENCE, onCaldevPresence);
    };
  }, [enabled, email]);

  const inCall = IN_CALL_PHASES.has(phone.state.phase) || inWorkspaceCall || caldevStatus === "in_call";
  const inMeeting = useInCalendarMeeting(email) || caldevStatus === "in_meeting";
  const effective = resolvePresence(manual, inCall, inMeeting);

  useEffect(() => {
    setEffective(effective);
  }, [effective, setEffective]);

  useEffect(() => {
    if (!enabled || !email || storeTeams.length > 0) return;
    let cancelled = false;
    workspaceApi
      .listTeams(email)
      .then((teams) => {
        if (!cancelled) setFetchedTeamIds(teams.map((team) => team.id));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [enabled, email, storeTeams.length]);

  const teamIds = useMemo(
    () => (storeTeams.length > 0 ? storeTeams.map((team) => team.id) : fetchedTeamIds),
    [storeTeams, fetchedTeamIds],
  );

  useEffect(() => {
    if (!enabled || !email || teamIds.length === 0) return;
    const key = `${email}|${effective}|${effectiveCustom}|${teamIds.join(",")}`;
    if (key === lastPublished.current) return;
    const timer = setTimeout(() => {
      lastPublished.current = key;
      for (const teamId of teamIds) {
        workspaceApi.updateMyStatus(teamId, effective, effectiveCustom, email).catch(() => {
          lastPublished.current = "";
        });
      }
    }, PUBLISH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [enabled, email, effective, effectiveCustom, teamIds]);

  useEffect(() => {
    if (!enabled || !email || teamIds.length === 0 || !isAutoStatus(effective)) return;
    const restore = () => {
      for (const teamId of teamIds) {
        workspaceApi.updateMyStatus(teamId, manual, custom, email, true).catch(() => {});
      }
    };
    window.addEventListener("pagehide", restore);
    return () => window.removeEventListener("pagehide", restore);
  }, [enabled, email, effective, manual, custom, teamIds]);

  return null;
}
