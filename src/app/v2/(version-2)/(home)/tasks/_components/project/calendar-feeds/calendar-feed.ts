import type { getCalendarFeeds } from "../../../_fetchers/calendar-feed";

export type CalendarFeed = Awaited<ReturnType<typeof getCalendarFeeds>>[number];
