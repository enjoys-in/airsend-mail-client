"use client";

import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { CalendarActionsProvider, useCalendarContext, type CalendarEventActions } from "./calendar-context";
import { EventDeleteDialog } from "./event-context-menu";
import {
  addDays,
  addMonths,
  addWeeks,
  endOfDay,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isWithinInterval,
  startOfDay,
  startOfWeek,
  subMonths,
  subWeeks,
} from "date-fns";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Plus,
  PanelLeft,
} from "lucide-react";
import { toast } from "sonner";

import {
  addHoursToDate,
  AgendaDaysToShow,
  AgendaView,
  CalendarDndProvider,
  CalendarEvent,
  CalendarView,
  DayView,
  EditScope,
  EventDialog,
  EventGap,
  EventHeight,
  MonthView,
  WeekCellsHeight,
  WeekView,
} from ".";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import SidebarCalendar from "../sidebar-calendar";
import BookingPageButton from "../booking-page-button";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";

import { ScrollToHour } from "./constants";

export interface EventCalendarProps {
  events?: CalendarEvent[];
  onEventAdd?: (event: CalendarEvent) => void;
  onEventUpdate?: (event: CalendarEvent) => void;
  /** scope: for a recurring occurrence, cancel only it ("occurrence") or the whole series */
  onEventDelete?: (eventId: string, scope?: EditScope) => void;
  className?: string;
  initialView?: CalendarView;
}

export function EventCalendar({
  events = [],
  onEventAdd,
  onEventUpdate,
  onEventDelete,
  className,
  initialView = "month",
}: EventCalendarProps) {
  const { currentDate, setCurrentDate } = useCalendarContext();
  // Phones open on the day view: seven week columns are ~43px wide at 360px (the page renders on the client only)
  const [panelOpen, setPanelOpen] = useState(false);
  const [view, setView] = useState<CalendarView>(() =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches ? "day" : initialView,
  );
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isEventDialogOpen, setIsEventDialogOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(
    null,
  );

  // Auto-scroll to business hours when switching to week/day view
  useEffect(() => {
    if ((view === "week" || view === "day") && scrollRef.current) {
      // Small delay to let the DOM render the time grid
      requestAnimationFrame(() => {
        if (scrollRef.current) {
          // If today is on screen, bring the current time into view; otherwise business hours.
          const now = new Date();
          const todayInView =
            view === "day"
              ? isSameDay(now, currentDate)
              : isWithinInterval(now, {
                  start: startOfWeek(currentDate),
                  end: endOfWeek(currentDate),
                });
          const targetHour = todayInView
            ? Math.max(0, now.getHours() + now.getMinutes() / 60 - 3)
            : ScrollToHour;
          // leave room so the hour label isn't hidden under the sticky day header
          scrollRef.current.scrollTop = Math.max(0, targetHour * WeekCellsHeight - 16);
        }
      });
    }
  }, [view]);

  // Keyboard shortcuts for view switching
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        isEventDialogOpen ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target instanceof HTMLElement && e.target.isContentEditable)
      ) {
        return;
      }

      switch (e.key.toLowerCase()) {
        case "m":
          setView("month");
          break;
        case "w":
          setView("week");
          break;
        case "d":
          setView("day");
          break;
        case "a":
          setView("agenda");
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isEventDialogOpen]);

  const handlePrevious = useCallback(() => {
    if (view === "month") setCurrentDate(subMonths(currentDate, 1));
    else if (view === "week") setCurrentDate(subWeeks(currentDate, 1));
    else if (view === "day") setCurrentDate(addDays(currentDate, -1));
    else if (view === "agenda") setCurrentDate(addDays(currentDate, -AgendaDaysToShow));
  }, [view, currentDate, setCurrentDate]);

  const handleNext = useCallback(() => {
    if (view === "month") setCurrentDate(addMonths(currentDate, 1));
    else if (view === "week") setCurrentDate(addWeeks(currentDate, 1));
    else if (view === "day") setCurrentDate(addDays(currentDate, 1));
    else if (view === "agenda") setCurrentDate(addDays(currentDate, AgendaDaysToShow));
  }, [view, currentDate, setCurrentDate]);

  const handleToday = useCallback(() => {
    setCurrentDate(new Date());
  }, [setCurrentDate]);

  const handleEventSelect = useCallback((event: CalendarEvent) => {
    setSelectedEvent(event);
    setIsEventDialogOpen(true);
  }, []);

  const handleEventCreate = useCallback((startTime: Date, options?: { allDay?: boolean }) => {
    if (options?.allDay) {
      setSelectedEvent({ id: "", title: "", start: startOfDay(startTime), end: endOfDay(startTime), allDay: true });
      setIsEventDialogOpen(true);
      return;
    }
    // Snap to 15-minute intervals
    const minutes = startTime.getMinutes();
    const remainder = minutes % 15;
    if (remainder !== 0) {
      if (remainder < 7.5) {
        startTime.setMinutes(minutes - remainder);
      } else {
        startTime.setMinutes(minutes + (15 - remainder));
      }
      startTime.setSeconds(0);
      startTime.setMilliseconds(0);
    }

    const newEvent: CalendarEvent = {
      id: "",
      title: "",
      start: startTime,
      end: addHoursToDate(startTime, 1),
      allDay: false,
    };
    setSelectedEvent(newEvent);
    setIsEventDialogOpen(true);
  }, []);

  const handleEventSave = useCallback((event: CalendarEvent) => {
    if (event.id) {
      onEventUpdate?.(event);
      toast(`Event "${event.title}" updated`, {
        description: format(new Date(event.start), "MMM d, yyyy"),
        position: "bottom-left",
      });
    } else {
      onEventAdd?.(event);
      toast(`Event "${event.title}" added`, {
        description: format(new Date(event.start), "MMM d, yyyy"),
        position: "bottom-left",
      });
    }
    setIsEventDialogOpen(false);
    setSelectedEvent(null);
  }, [onEventAdd, onEventUpdate]);

  const handleEventDelete = useCallback((eventId: string, scope?: EditScope) => {
    const deletedEvent = events.find((e) => e.id === eventId);
    onEventDelete?.(eventId, scope);
    setIsEventDialogOpen(false);
    setSelectedEvent(null);

    if (deletedEvent) {
      toast(`Event "${deletedEvent.title}" deleted`, {
        description: format(new Date(deletedEvent.start), "MMM d, yyyy"),
        position: "bottom-left",
      });
    }
  }, [events, onEventDelete]);

  const handleEventUpdate = useCallback((updatedEvent: CalendarEvent) => {
    // Drag & drop moves only this event / this occurrence of a series
    onEventUpdate?.({ ...updatedEvent, editScope: "occurrence" });
    toast(`Event "${updatedEvent.title}" moved`, {
      description: format(new Date(updatedEvent.start), "MMM d, yyyy"),
      position: "bottom-left",
    });
  }, [onEventUpdate]);

  // ── Context-menu actions ──
  const [clipboard, setClipboard] = useState<CalendarEvent | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CalendarEvent | null>(null);

  const actions = useMemo<CalendarEventActions>(() => {
    /** A new, single event with the source's fields (no recurrence and no guests, so nobody is invited again). */
    const copyOf = (source: CalendarEvent, start: Date, end: Date): CalendarEvent => ({
      id: "",
      title: source.title,
      description: source.description,
      start,
      end,
      allDay: source.allDay,
      color: source.color,
      label: source.label,
      location: source.location,
      calendarId: source.calendarId,
      categories: source.categories,
    });
    return {
      openEvent: handleEventSelect,
      createEventAt: handleEventCreate,
      updateEvent: (event) => {
        onEventUpdate?.(event);
        toast(`Event "${event.title}" updated`, { position: "bottom-left" });
      },
      duplicateEvent: (event) => {
        onEventAdd?.(copyOf(event, new Date(event.start), new Date(event.end)));
        toast(`Event "${event.title}" duplicated`, { position: "bottom-left" });
      },
      requestDelete: setPendingDelete,
      clipboard,
      copyEvent: (event) => {
        setClipboard(event);
        toast(`Event "${event.title}" copied`, { position: "bottom-left" });
      },
      pasteEventAt: (date, time) => {
        if (!clipboard) return;
        const copiedStart = new Date(clipboard.start);
        const duration = new Date(clipboard.end).getTime() - copiedStart.getTime();
        const start = new Date(date);
        if (clipboard.allDay) start.setHours(0, 0, 0, 0);
        else if (time !== undefined) start.setHours(Math.floor(time), Math.round((time % 1) * 60), 0, 0);
        else start.setHours(copiedStart.getHours(), copiedStart.getMinutes(), 0, 0);
        onEventAdd?.(copyOf(clipboard, start, new Date(start.getTime() + duration)));
        toast(`Event "${clipboard.title}" pasted`, {
          description: format(start, "MMM d, yyyy"),
          position: "bottom-left",
        });
      },
      goToDay: (date) => {
        setCurrentDate(date);
        setView("day");
      },
    };
  }, [handleEventSelect, handleEventCreate, onEventAdd, onEventUpdate, clipboard, setCurrentDate]);

  const isNarrow = useMediaQuery("(max-width: 639px)");
  const viewTitle = useMemo(() => {
    if (view === "month") {
      return format(currentDate, "MMMM yyyy");
    } else if (view === "week") {
      const start = startOfWeek(currentDate, { weekStartsOn: 0 });
      const end = endOfWeek(currentDate, { weekStartsOn: 0 });
      if (isSameMonth(start, end)) {
        return format(start, "MMMM yyyy");
      } else {
        return `${format(start, "MMM")} – ${format(end, "MMM yyyy")}`;
      }
    } else if (view === "day") {
      return format(currentDate, isNarrow ? "EEE, MMM d" : "EEE, MMM d, yyyy");
    } else if (view === "agenda") {
      const start = currentDate;
      const end = addDays(currentDate, AgendaDaysToShow - 1);
      if (isSameMonth(start, end)) {
        return format(start, "MMMM yyyy");
      } else {
        return `${format(start, "MMM")} – ${format(end, "MMM yyyy")}`;
      }
    } else {
      return format(currentDate, "MMMM yyyy");
    }
  }, [currentDate, view, isNarrow]);

  return (
    <div
      className="flex flex-1 flex-col overflow-hidden"
      style={
        {
          "--event-height": `${EventHeight}px`,
          "--event-gap": `${EventGap}px`,
          "--week-cells-height": `${WeekCellsHeight}px`,
        } as React.CSSProperties
      }
    >
      <CalendarDndProvider onEventUpdate={handleEventUpdate}>
        {/* ── Fixed header ── */}
        <header
          className={cn(
            "flex h-12 shrink-0 items-center gap-2",
            "border-b border-border/40 bg-background/95 backdrop-blur-sm",
            className,
          )}
        >
          <div className="flex items-center justify-between w-full px-4">
            {/* Left: title (shrinks and truncates so the actions on the right stay on screen) */}
            <div className="flex min-w-0 flex-1 items-center gap-2">
              {/* Phones: the mini calendar, calendars and subscriptions (the app sidebar's panel is hidden there) */}
              <Sheet open={panelOpen} onOpenChange={setPanelOpen}>
                <SheetTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="-ml-2 h-8 w-8 shrink-0 rounded-full text-muted-foreground hover:text-foreground md:hidden"
                    aria-label="Calendars"
                  >
                    <PanelLeft className="h-4 w-4" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="flex w-[300px] max-w-[85vw] flex-col p-0 md:hidden">
                  <SheetTitle className="sr-only">Calendars</SheetTitle>
                  <SidebarCalendar variant="sheet" onNavigate={() => setPanelOpen(false)} />
                </SheetContent>
              </Sheet>
              <h2 className="text-sm font-medium truncate">
                {viewTitle}
              </h2>
            </div>

            {/* Right: nav + view tabs + actions */}
            <div className="flex shrink-0 items-center gap-1">
              <div className="flex items-center">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground hover:bg-accent transition-colors duration-150"
                  onClick={handlePrevious}
                  aria-label="Previous"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground hover:bg-accent transition-colors duration-150"
                  onClick={handleNext}
                  aria-label="Next"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>

              <Button
                variant="ghost"
                size="sm"
                className="h-8 px-3 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent transition-colors duration-150"
                onClick={handleToday}
              >
                Today
              </Button>

              <Separator orientation="vertical" className="mx-1 h-4 bg-border/40 max-sm:hidden" />

              {/* View switcher tabs — active view is highlighted */}
              <div className="hidden lg:flex items-center gap-0.5 rounded-lg bg-muted/50 p-0.5">
                {(["day", "week", "month", "agenda"] as CalendarView[]).map(
                  (v) => (
                    <Button
                      key={v}
                      variant="ghost"
                      size="sm"
                      className={cn(
                        "h-7 px-2.5 text-xs font-medium capitalize transition-all duration-150",
                        view === v
                          ? "bg-background text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                      onClick={() => setView(v)}
                    >
                      {v}
                    </Button>
                  ),
                )}
              </div>

              {/* Phones and tablets: dropdown */}
              <div className="lg:hidden">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 gap-1 px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent transition-colors duration-150"
                    >
                      <span className="capitalize">{view}</span>
                      <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-32">
                    <DropdownMenuItem onClick={() => setView("day")}>
                      Day <DropdownMenuShortcut>D</DropdownMenuShortcut>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setView("week")}>
                      Week <DropdownMenuShortcut>W</DropdownMenuShortcut>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setView("month")}>
                      Month <DropdownMenuShortcut>M</DropdownMenuShortcut>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setView("agenda")}>
                      Agenda <DropdownMenuShortcut>A</DropdownMenuShortcut>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <BookingPageButton />

              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground hover:bg-accent transition-colors duration-150"
                onClick={() => {
                  setSelectedEvent(null);
                  setIsEventDialogOpen(true);
                }}
                aria-label="New Event"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </header>

        {/* ── Scrollable content area ── */}
        <CalendarActionsProvider value={actions}>
          <div ref={scrollRef} className="flex-1 overflow-auto pb-[calc(5rem+env(safe-area-inset-bottom))]">
            {view === "month" && (
              <MonthView
                currentDate={currentDate}
                events={events}
                onEventSelect={handleEventSelect}
                onEventCreate={handleEventCreate}
              />
            )}
            {view === "week" && (
              <WeekView
                currentDate={currentDate}
                events={events}
                onEventSelect={handleEventSelect}
                onEventCreate={handleEventCreate}
              />
            )}
            {view === "day" && (
              <DayView
                currentDate={currentDate}
                events={events}
                onEventSelect={handleEventSelect}
                onEventCreate={handleEventCreate}
              />
            )}
            {view === "agenda" && (
              <AgendaView
                currentDate={currentDate}
                events={events}
                onEventSelect={handleEventSelect}
              />
            )}
          </div>
        </CalendarActionsProvider>

        <EventDialog
          event={selectedEvent}
          isOpen={isEventDialogOpen}
          onClose={() => {
            setIsEventDialogOpen(false);
            setSelectedEvent(null);
          }}
          onSave={handleEventSave}
          onDelete={handleEventDelete}
          onDuplicate={actions.duplicateEvent}
        />

        <EventDeleteDialog
          event={pendingDelete}
          onCancel={() => setPendingDelete(null)}
          onConfirm={(eventId, scope) => {
            setPendingDelete(null);
            handleEventDelete(eventId, scope);
          }}
        />
      </CalendarDndProvider>
    </div>
  );
}
