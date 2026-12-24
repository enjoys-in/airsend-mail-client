"use client";

import type { ReactNode } from "react";
import { CalendarClock, CalendarPlus, CalendarRange, ClipboardPaste } from "lucide-react";

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";

import { useCalendarActions } from "./calendar-context";
import { DefaultStartHour } from "./constants";
import { menuIconClass, menuItemClass, useCoarsePointer } from "./event-context-menu";

/**
 * Right-click menu of an empty time slot. `time` is the slot's hour (9.25 = 9:15) in the week and day views;
 * month-view day cells have none.
 */
export function SlotContextMenu({ date, time, children }: { date: Date; time?: number; children: ReactNode }) {
  const actions = useCalendarActions();
  const coarse = useCoarsePointer();

  if (!actions) return <>{children}</>;

  const isDayCell = time === undefined;
  const start = new Date(date);
  if (isDayCell) start.setHours(DefaultStartHour, 0, 0, 0);
  else start.setHours(Math.floor(time), Math.round((time % 1) * 60), 0, 0);

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild disabled={coarse}>
        <div className="contents">{children}</div>
      </ContextMenuTrigger>
      <ContextMenuContent className="w-52">
        <ContextMenuItem className={menuItemClass} onClick={() => actions.createEventAt(start)}>
          <CalendarPlus className={menuIconClass} /> New event here
        </ContextMenuItem>
        <ContextMenuItem className={menuItemClass} onClick={() => actions.createEventAt(date, { allDay: true })}>
          <CalendarRange className={menuIconClass} /> New all-day event
        </ContextMenuItem>
        <ContextMenuItem
          className={menuItemClass}
          disabled={!actions.clipboard}
          onClick={() => actions.pasteEventAt(date, time)}
        >
          <ClipboardPaste className={menuIconClass} /> Paste
        </ContextMenuItem>
        {isDayCell && (
          <>
            <ContextMenuSeparator />
            <ContextMenuItem className={menuItemClass} onClick={() => actions.goToDay(date)}>
              <CalendarClock className={menuIconClass} /> Go to day
            </ContextMenuItem>
          </>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
