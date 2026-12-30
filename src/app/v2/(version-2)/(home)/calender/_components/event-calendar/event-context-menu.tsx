"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  CalendarDays,
  Copy,
  CopyPlus,
  Download,
  Link2,
  Pencil,
  Trash2,
  Video,
} from "lucide-react";
import { toast } from "sonner";

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { createAirSendMeeting } from "@/lib/calendar/generate-meeting";
import { joinLocation, splitLocation } from "@/lib/calendar/meeting-link";
import { meetingErrorMessage } from "@/lib/meet-url";

import { useCalDevStore } from "../../_lib/caldev-store";
import { getEvents } from "../../_lib/caldev-api";
import { parseOccurrenceId } from "../../_lib/recurrence";
import { useCalendarActions } from "./calendar-context";
import type { CalendarEvent, EditScope } from "./types";

/**
 * True when the primary pointer is coarse (a touch screen). The menus are off there: the long press that opens
 * a context menu is also how dnd-kit starts dragging an event.
 */
export function useCoarsePointer(): boolean {
  const [coarse, setCoarse] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(pointer: coarse)");
    const update = () => setCoarse(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return coarse;
}

export const menuItemClass = "gap-2 text-[13px]";
export const menuIconClass = "h-4 w-4 text-muted-foreground";

function isOccurrence(event: CalendarEvent): boolean {
  return !!(event.occurrenceKey || parseOccurrenceId(event.id).key);
}

function seriesIdOf(event: CalendarEvent): string {
  return event.seriesId || parseOccurrenceId(event.id).seriesId;
}

function downloadFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** The event to copy for Duplicate/Copy: copies of an event from a read-only calendar go to the default calendar. */
export function copySourceOf(event: CalendarEvent): CalendarEvent {
  const calendar = useCalDevStore.getState().calendars.find((c) => c.id === event.calendarId);
  return calendar?.is_readonly ? { ...event, calendarId: undefined } : event;
}

/** Saves the event's calendar file (the whole series for an occurrence). Shared by this menu and the event dialog. */
export async function downloadEventIcs(event: CalendarEvent) {
  const seriesId = seriesIdOf(event);
  let ics = useCalDevStore.getState().rawEvents.find((e) => e.id === seriesId)?.raw_ics || "";
  try {
    const accountId = useCalDevStore.getState().accountId;
    if (!ics && accountId) ics = (await getEvents(accountId, [seriesId]))[0]?.raw_ics || "";
  } catch {
    // reported below
  }
  if (!ics) {
    toast.error("This event has no calendar file yet");
    return;
  }
  downloadFile(`${(event.title || "event").replace(/[^a-zA-Z0-9]+/g, "_")}.ics`, ics, "text/calendar");
}

/** Right-click menu of an event, in every view. */
export function EventContextMenu({ event, children }: { event: CalendarEvent; children: ReactNode }) {
  const actions = useCalendarActions();
  const coarse = useCoarsePointer();
  const calendars = useCalDevStore((s) => s.calendars);

  if (!actions) return <>{children}</>;

  const calendar = calendars.find((c) => c.id === event.calendarId);
  // Not saved yet (optimistic id) or in a calendar that cannot be written: nothing to change.
  const readonly = !!calendar?.is_readonly || event.id.startsWith("temp-");
  const { place, link } = splitLocation(event.location);
  const moveTargets = calendars.filter((c) => !c.is_readonly && c.id !== event.calendarId);
  const copySource = copySourceOf(event);
  // A series is changed as a whole from here: the menu has no "only this occurrence" choice.
  const asSeries: Pick<CalendarEvent, "editScope"> = isOccurrence(event) ? { editScope: "series" } : {};

  const copyMeetingLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Meeting link copied");
    } catch {
      toast.error("Could not copy the link");
    }
  };

  const addMeetLink = async () => {
    try {
      const meeting = await createAirSendMeeting(event.title);
      actions.updateEvent({ ...event, ...asSeries, location: joinLocation(place, meeting.url) });
    } catch (err) {
      toast.error(meetingErrorMessage(err));
    }
  };

  const downloadIcs = () => downloadEventIcs(event);

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild disabled={coarse}>
        <div className="contents">{children}</div>
      </ContextMenuTrigger>
      <ContextMenuContent className="w-56">
        <ContextMenuItem className={menuItemClass} disabled={readonly} onClick={() => actions.openEvent(event)}>
          <Pencil className={menuIconClass} /> Open / Edit
        </ContextMenuItem>
        <ContextMenuItem className={menuItemClass} onClick={() => actions.duplicateEvent(copySource)}>
          <CopyPlus className={menuIconClass} /> Duplicate
        </ContextMenuItem>
        <ContextMenuItem className={menuItemClass} onClick={() => actions.copyEvent(copySource)}>
          <Copy className={menuIconClass} /> Copy
        </ContextMenuItem>

        <ContextMenuSeparator />

        {link ? (
          <ContextMenuItem className={menuItemClass} onClick={() => void copyMeetingLink()}>
            <Link2 className={menuIconClass} /> Copy meeting link
          </ContextMenuItem>
        ) : (
          <ContextMenuItem className={menuItemClass} disabled={readonly} onClick={() => void addMeetLink()}>
            <Video className={menuIconClass} /> Add AirSend Meet link
          </ContextMenuItem>
        )}
        {moveTargets.length > 0 && (
          <ContextMenuSub>
            <ContextMenuSubTrigger className={menuItemClass} disabled={readonly}>
              <CalendarDays className={menuIconClass} /> Move to calendar
            </ContextMenuSubTrigger>
            <ContextMenuSubContent className="w-48 max-h-64 overflow-y-auto">
              {moveTargets.map((c) => (
                <ContextMenuItem
                  key={c.id}
                  className={menuItemClass}
                  onClick={() => actions.updateEvent({ ...event, ...asSeries, calendarId: c.id })}
                >
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
                  <span className="truncate">{c.name}</span>
                </ContextMenuItem>
              ))}
            </ContextMenuSubContent>
          </ContextMenuSub>
        )}
        <ContextMenuItem className={menuItemClass} onClick={() => void downloadIcs()}>
          <Download className={menuIconClass} /> Download .ics
        </ContextMenuItem>

        <ContextMenuSeparator />

        <ContextMenuItem
          className={`${menuItemClass} text-destructive focus:text-destructive`}
          disabled={readonly}
          onClick={() => actions.requestDelete(event)}
        >
          <Trash2 className="h-4 w-4" /> Delete
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

/** Confirms a delete from the context menu; an occurrence of a series can go alone or with the whole series. */
export function EventDeleteDialog({
  event,
  onCancel,
  onConfirm,
}: {
  event: CalendarEvent | null;
  onCancel: () => void;
  onConfirm: (eventId: string, scope?: EditScope) => void;
}) {
  const occurrence = !!event && isOccurrence(event);
  return (
    <AlertDialog open={!!event} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete &quot;{event?.title || "(no title)"}&quot;?</AlertDialogTitle>
          <AlertDialogDescription>
            {occurrence
              ? "This event repeats. Delete only this occurrence, or every event in the series?"
              : "The event is removed from your calendar, and guests get a cancellation."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          {occurrence ? (
            <>
              <Button variant="outline" onClick={() => event && onConfirm(event.id, "occurrence")}>
                This occurrence
              </Button>
              <Button variant="destructive" onClick={() => event && onConfirm(event.id, "series")}>
                All events in the series
              </Button>
            </>
          ) : (
            <Button variant="destructive" onClick={() => event && onConfirm(event.id)}>
              Delete
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
