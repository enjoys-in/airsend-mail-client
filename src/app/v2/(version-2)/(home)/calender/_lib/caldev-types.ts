// ============================================================================
// CalDev API Types — Matches the CalDev Go server data models
// ============================================================================

import type { EventColor } from "../_components/event-calendar/types";

// ---------------------------------------------------------------------------
// Core Data Models
// ---------------------------------------------------------------------------

export interface CalDevCalendar {
  id: string;
  tenant_id: string;
  user_id: string;
  name: string;
  description: string;
  color: string; // hex e.g. "#4F46E5"
  timezone: string;
  sort_order: number;
  ctag: string;
  sync_token: string;
  is_default: boolean;
  is_visible: boolean;
  is_readonly: boolean;
  supported_components: string[];
  max_resource_size: number;
  properties: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface CalDevAttendee {
  email: string;
  display_name: string;
  role: "CHAIR" | "REQ-PARTICIPANT" | "OPT-PARTICIPANT" | "NON-PARTICIPANT";
  status: "NEEDS-ACTION" | "ACCEPTED" | "DECLINED" | "TENTATIVE";
  rsvp: boolean;
  type: "INDIVIDUAL" | "GROUP" | "ROOM" | "RESOURCE";
}

export interface CalDevEvent {
  id: string;
  tenant_id: string;
  user_id: string;
  calendar_id: string;
  uid: string;
  summary: string;
  description: string;
  location: string;
  dtstart: string; // ISO 8601
  dtend: string; // ISO 8601
  duration: string;
  all_day: boolean;
  recurrence_rule: string;
  recurrence_id: string;
  /** IANA zone of a timed event's wall-clock times ("Etc/UTC" = fixed UTC) */
  time_zone: string;
  /** Single-occurrence changes, keyed by original start (UI_GUIDE §6) */
  recurrence_overrides: Record<string, OccurrencePatch | null>;
  sequence: number;
  status: "CONFIRMED" | "TENTATIVE" | "CANCELLED";
  transparency: "OPAQUE" | "TRANSPARENT";
  classification: "PUBLIC" | "PRIVATE" | "CONFIDENTIAL";
  organizer: string; // "mailto:user@example.com"
  attendees: CalDevAttendee[];
  categories: string[];
  priority: number;
  url: string;
  geo: string;
  dtstamp: string;
  etag: string;
  raw_ics: string;
  size_bytes: number;
  component_type: string;
  properties: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

/** JMAP recurrenceOverrides value: only what differs from the series */
export interface OccurrencePatch {
  start?: string;
  end?: string;
  title?: string;
  description?: string;
  location?: string;
  status?: string;
  excluded?: boolean;
}

export interface CalDevSubscription {
  id: string;
  tenant_id: string;
  user_id: string;
  calendar_id: string;
  source_type: "google" | "outlook" | "ics_url";
  source_url: string;
  display_name: string;
  color: string;
  auth_type: "none" | "basic" | "bearer" | "api_key";
  is_enabled: boolean;
  sync_interval: number;
  last_synced_at: string;
  last_etag: string;
  last_error: string;
  error_count: number;
  events_count: number;
  created_at: string;
  updated_at: string;
}

export interface CalDevAppPassword {
  id: string;
  label: string;
  scopes: string[];
  /** null until a client signs in with it. */
  last_used_at: string | null;
  created_at: string;
  /** Present only in the response that generated it; it can't be read again. */
  password?: string;
}

/** PATCH /api/app-passwords/:id — send label, and/or password or generate (not both). */
export interface UpdateAppPasswordPayload {
  label?: string;
  password?: string;
  generate?: boolean;
}

// ---------------------------------------------------------------------------
// REST Envelope
// ---------------------------------------------------------------------------

export interface CalDevRestResponse<T = unknown> {
  success: boolean;
  message: string;
  result: T;
  error?: {
    details?: string;
  };
}

// ---------------------------------------------------------------------------
// JMAP Types (RFC 8620)
// ---------------------------------------------------------------------------

export type JMAPMethodName =
  | "Calendar/get"
  | "Calendar/set"
  | "CalendarEvent/get"
  | "CalendarEvent/set"
  | "CalendarEvent/query"
  | "CalendarEvent/changes";

export type JMAPMethodCall = [JMAPMethodName, Record<string, unknown>, string];

export interface JMAPRequest {
  using: string[];
  methodCalls: JMAPMethodCall[];
}

export interface JMAPMethodResponse {
  accountId: string;
  state: string;
  list?: unknown[];
  notFound?: string[];
  // Set responses use Record, Changes responses use string[]
  created?: Record<string, unknown> | string[];
  updated?: Record<string, unknown> | string[];
  destroyed?: string[];
  notCreated?: Record<string, unknown>;
  notUpdated?: Record<string, unknown>;
  notDestroyed?: Record<string, unknown>;
  // Query response
  ids?: string[];
  total?: number;
  position?: number;
  // Changes response
  oldState?: string;
  newState?: string;
  hasMoreChanges?: boolean;
}

export type JMAPResponseEntry = [string, JMAPMethodResponse, string];

export interface JMAPResponse {
  methodResponses: JMAPResponseEntry[];
  sessionState: string;
}

export interface JMAPSession {
  capabilities: Record<string, unknown>;
  accounts: Record<
    string,
    { name: string; isPersonal: boolean; isReadOnly: boolean }
  >;
  primaryAccounts: Record<string, string>;
  username: string;
  apiUrl: string;
  state: string;
}

// ---------------------------------------------------------------------------
// Create / Update payloads
// ---------------------------------------------------------------------------

export interface CreateCalendarPayload {
  name: string;
  color?: string;
  description?: string;
  timezone?: string;
}

export interface UpdateCalendarPayload {
  name?: string;
  color?: string;
  description?: string;
  timezone?: string;
  is_visible?: boolean;
}

export interface CreateEventPayload {
  calendar_id: string;
  summary: string;
  description?: string;
  location?: string;
  dtstart: string;
  dtend: string;
  all_day?: boolean;
  status?: string;
  time_zone?: string;
  recurrence_rule?: string;
  attendees?: Omit<CalDevAttendee, "status">[];
  categories?: string[];
}

export interface UpdateEventPayload {
  summary?: string;
  description?: string;
  location?: string;
  dtstart?: string;
  dtend?: string;
  all_day?: boolean;
  status?: string;
  calendar_id?: string;
  time_zone?: string;
  recurrence_rule?: string;
  /** null value removes an override (occurrence returns to the series) */
  recurrence_overrides?: Record<string, OccurrencePatch | null>;
  attendees?: CalDevAttendee[];
  categories?: string[];
}

export interface CreateSubscriptionPayload {
  source_url: string;
  display_name?: string;
  color?: string;
  source_type?: string;
  auth_type?: string;
  auth_credentials?: string;
  sync_interval?: number;
  calendar_id?: string;
}

export interface UpdateSubscriptionPayload {
  display_name?: string;
  color?: string;
  source_url?: string;
  auth_type?: string;
  auth_credentials?: string;
  is_enabled?: boolean;
  sync_interval?: number;
}

export interface RSVPPayload {
  event_uid: string;
  response: "ACCEPTED" | "DECLINED" | "TENTATIVE" | "accept" | "decline" | "maybe";
}

// ---------------------------------------------------------------------------
// Mapping helpers – convert between CalDev API events ↔ UI CalendarEvent
// ---------------------------------------------------------------------------

import type { CalendarEvent } from "../_components/event-calendar/types";
import { allDayFromAPI, uiRangeToAPI, userTimeZone } from "./recurrence";

/** Map hex color to nearest EventColor */
export function hexToEventColor(hex: string): EventColor {
  const map: Record<string, EventColor> = {
    "#3B82F6": "blue",
    "#4F46E5": "blue",
    "#6366F1": "violet",
    "#8B5CF6": "violet",
    "#F97316": "orange",
    "#FB923C": "orange",
    "#EF4444": "rose",
    "#F43F5E": "rose",
    "#EC4899": "rose",
    "#10B981": "emerald",
    "#059669": "emerald",
    "#22C55E": "emerald",
  };
  const upper = hex?.toUpperCase();
  if (map[upper]) return map[upper];

  // Fallback: parse hex and find nearest
  const r = parseInt(upper?.slice(1, 3) || "00", 16);
  const g = parseInt(upper?.slice(3, 5) || "00", 16);
  const b = parseInt(upper?.slice(5, 7) || "00", 16);

  if (r > 200 && g < 100 && b < 100) return "rose";
  if (r > 200 && g > 100 && b < 100) return "orange";
  if (b > 150 && r < 150 && g < 150) return "blue";
  if (b > 150 && r > 100) return "violet";
  if (g > 150 && r < 150) return "emerald";

  return "blue";
}

export const EVENT_COLOR_HEX: Record<EventColor, string> = {
  blue: "#3B82F6",
  violet: "#8B5CF6",
  orange: "#F97316",
  rose: "#F43F5E",
  emerald: "#10B981",
};

/**
 * Extract a flat location string from JMAP `locations` map.
 * JMAP returns: { "1": { "name": "Room 42" }, ... }
 * We join all location names with ", ".
 */
function extractLocation(raw: Record<string, any>): string {
  if (typeof raw.location === "string" && raw.location) return raw.location;
  if (raw.locations && typeof raw.locations === "object") {
    const names = Object.values(raw.locations)
      .map((loc: any) => loc?.name)
      .filter(Boolean);
    if (names.length) return names.join(", ");
  }
  return "";
}

/**
 * Convert JMAP `participants` map → CalDevAttendee[].
 * JMAP returns: { "1": { name, email, kind, roles: { attendee: true }, participationStatus, expectReply } }
 */
function extractAttendees(raw: Record<string, any>): CalDevAttendee[] {
  // Already an array (snake_case response)
  if (Array.isArray(raw.attendees) && raw.attendees.length) return raw.attendees;
  if (!raw.participants || typeof raw.participants !== "object") return [];

  return Object.values(raw.participants).map((p: any) => {
    const roles = p.roles || {};
    let role: CalDevAttendee["role"] = "REQ-PARTICIPANT";
    if (roles.chair) role = "CHAIR";
    else if (roles["opt-participant"]) role = "OPT-PARTICIPANT";
    else if (roles["non-participant"]) role = "NON-PARTICIPANT";

    let kind: CalDevAttendee["type"] = "INDIVIDUAL";
    if (p.kind === "group") kind = "GROUP";
    else if (p.kind === "resource") kind = "RESOURCE";
    else if (p.kind === "location") kind = "ROOM";

    return {
      email: p.email ?? p.sendTo?.imip?.replace("mailto:", "") ?? "",
      display_name: p.name ?? "",
      role,
      status: (p.participationStatus ?? "NEEDS-ACTION") as CalDevAttendee["status"],
      rsvp: p.expectReply ?? false,
      type: kind,
    };
  });
}

/**
 * Extract recurrence rule string from JMAP `recurrenceRules` array.
 * JMAP returns: [{ "rule": "FREQ=WEEKLY;BYDAY=MO" }]
 * We take the first rule string.
 */
function extractRecurrenceRule(raw: Record<string, any>): string {
  if (typeof raw.recurrence_rule === "string" && raw.recurrence_rule) return raw.recurrence_rule;
  if (typeof raw.recurrenceRule === "string" && raw.recurrenceRule) return raw.recurrenceRule;
  if (Array.isArray(raw.recurrenceRules) && raw.recurrenceRules.length) {
    const first = raw.recurrenceRules[0];
    return typeof first === "string" ? first : first?.rule ?? "";
  }
  return "";
}

/**
 * Normalize a JMAP Calendar/get response (camelCase) into our internal
 * CalDevCalendar shape (snake_case).
 */
export function normalizeJMAPCalendar(raw: Record<string, any>): CalDevCalendar {
  return {
    id:                   raw.id ?? "",
    tenant_id:            raw.tenant_id ?? raw.tenantId ?? "",
    user_id:              raw.user_id ?? raw.userId ?? "",
    name:                 raw.name ?? "",
    description:          raw.description ?? "",
    color:                raw.color ?? "#4F46E5",
    timezone:             raw.timezone ?? "UTC",
    sort_order:           raw.sort_order ?? raw.sortOrder ?? 0,
    ctag:                 raw.ctag ?? "",
    sync_token:           raw.sync_token ?? raw.syncToken ?? "",
    is_default:           raw.is_default ?? raw.isDefault ?? false,
    is_visible:           raw.is_visible ?? raw.isVisible ?? true,
    is_readonly:          raw.is_readonly ?? raw.isReadOnly ?? false,
    supported_components: raw.supported_components ?? raw.supportedComponents ?? ["VEVENT"],
    max_resource_size:    raw.max_resource_size ?? raw.maxResourceSize ?? 0,
    properties:           raw.properties ?? raw.myRights ?? {},
    created_at:           raw.created_at ?? raw.created ?? "",
    updated_at:           raw.updated_at ?? raw.updated ?? "",
  };
}

/**
 * Build a complete CalDevCalendar by merging the create payload with the server response.
 * JMAP Calendar/set create only returns { id }, so we merge with the original payload.
 */
export function buildFullCalendar(
  payload: CreateCalendarPayload,
  serverResponse: Record<string, any>,
): CalDevCalendar {
  return {
    id:                   serverResponse.id ?? "",
    tenant_id:            "",
    user_id:              "",
    name:                 payload.name,
    description:          payload.description ?? "",
    color:                payload.color ?? "#4F46E5",
    timezone:             payload.timezone ?? "UTC",
    sort_order:           0,
    ctag:                 "",
    sync_token:           "",
    is_default:           false,
    is_visible:           true,
    is_readonly:          false,
    supported_components: ["VEVENT"],
    max_resource_size:    0,
    properties:           {},
    created_at:           new Date().toISOString(),
    updated_at:           new Date().toISOString(),
  };
}

/**
 * Normalize a JMAP CalendarEvent response (camelCase) into our internal
 * CalDevEvent shape (snake_case).
 */
export function normalizeJMAPEvent(raw: Record<string, any>): CalDevEvent {
  return {
    id:               raw.id ?? "",
    tenant_id:        raw.tenant_id ?? raw.tenantId ?? "",
    user_id:          raw.user_id ?? raw.userId ?? "",
    calendar_id:      raw.calendar_id ?? raw.calendarId ?? "",
    uid:              raw.uid ?? "",
    summary:          raw.summary ?? raw.title ?? "",
    description:      raw.description ?? "",
    location:         extractLocation(raw),
    dtstart:          raw.dtstart ?? raw.start ?? "",
    dtend:            raw.dtend ?? raw.end ?? raw.dtstart ?? raw.start ?? "",
    duration:         raw.duration ?? "",
    all_day:          raw.all_day ?? raw.isAllDay ?? false,
    recurrence_rule:  extractRecurrenceRule(raw),
    recurrence_id:    raw.recurrence_id ?? raw.recurrenceId ?? "",
    time_zone:        raw.time_zone ?? raw.timeZone ?? "",
    recurrence_overrides: raw.recurrence_overrides ?? raw.recurrenceOverrides ?? {},
    sequence:         raw.sequence ?? 0,
    status:           raw.status ?? "CONFIRMED",
    transparency:     raw.transparency ?? "OPAQUE",
    classification:   raw.classification ?? "PUBLIC",
    organizer:        raw.organizer ?? "",
    attendees:        extractAttendees(raw),
    categories:       raw.categories ?? [],
    priority:         raw.priority ?? 0,
    url:              raw.url ?? "",
    geo:              raw.geo ?? "",
    dtstamp:          raw.dtstamp ?? "",
    etag:             raw.etag ?? "",
    raw_ics:          raw.raw_ics ?? raw.rawIcs ?? "",
    size_bytes:       raw.size_bytes ?? raw.sizeBytes ?? 0,
    component_type:   raw.component_type ?? raw.componentType ?? "VEVENT",
    properties:       raw.properties ?? {},
    created_at:       raw.created_at ?? raw.created ?? "",
    updated_at:       raw.updated_at ?? raw.updated ?? "",
  };
}

/** Convert CalDev API event → UI CalendarEvent */
export function toCalendarEvent(
  apiEvent: CalDevEvent,
  calendarColor?: string,
): CalendarEvent {
  // All-day events are stored as 00:00Z of the first day with an exclusive
  // end — render them by date, not by local midnight (UI_GUIDE §11).
  const range = apiEvent.all_day
    ? allDayFromAPI(apiEvent.dtstart, apiEvent.dtend)
    : { start: new Date(apiEvent.dtstart), end: new Date(apiEvent.dtend) };
  return {
    id: apiEvent.id,
    title: apiEvent.summary || "(no title)",
    description: apiEvent.description,
    start: range.start,
    end: range.end,
    allDay: apiEvent.all_day,
    color: hexToEventColor(calendarColor || "#3B82F6"),
    location: apiEvent.location,
    label: apiEvent.categories?.[0],
    // CalDev metadata — preserved for roundtrip editing
    calendarId: apiEvent.calendar_id,
    attendees: apiEvent.attendees as any,
    categories: apiEvent.categories,
    recurrenceRule: apiEvent.recurrence_rule || undefined,
    status: apiEvent.status,
  };
}

/** Convert UI CalendarEvent → CalDev create payload */
export function toCreateEventPayload(
  uiEvent: CalendarEvent,
  calendarId: string,
): CreateEventPayload {
  const allDay = uiEvent.allDay || false;
  const range = uiRangeToAPI(uiEvent.start, uiEvent.end, allDay);
  return {
    calendar_id: calendarId,
    summary: uiEvent.title,
    description: uiEvent.description || "",
    location: uiEvent.location || "",
    dtstart: range.start,
    dtend: range.end,
    all_day: allDay,
    // UI_GUIDE §5: always send the user's zone on timed events
    ...(!allDay && { time_zone: userTimeZone() }),
    status: uiEvent.status || "CONFIRMED",
    attendees: uiEvent.attendees as any,
    categories: uiEvent.categories,
    recurrence_rule: uiEvent.recurrenceRule,
  };
}

/**
 * Build a complete CalDevEvent by merging the create payload with the server response.
 * JMAP Calendar/set create only returns server-assigned fields (id, uid, etc.),
 * so we must merge with the original payload to avoid missing data.
 */
export function buildFullEvent(
  payload: CreateEventPayload,
  serverResponse: Partial<CalDevEvent>,
): CalDevEvent {
  return {
    // Defaults for fields the server may not return
    id: "",
    tenant_id: "",
    user_id: "",
    uid: "",
    duration: "",
    recurrence_id: "",
    time_zone: payload.time_zone || "",
    recurrence_overrides: {},
    sequence: 0,
    transparency: "OPAQUE",
    classification: "PUBLIC",
    organizer: "",
    priority: 0,
    url: "",
    geo: "",
    dtstamp: new Date().toISOString(),
    etag: "",
    raw_ics: "",
    size_bytes: 0,
    component_type: "VEVENT",
    properties: {},
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    // From payload
    calendar_id: payload.calendar_id,
    summary: payload.summary,
    description: payload.description || "",
    location: payload.location || "",
    dtstart: payload.dtstart,
    dtend: payload.dtend,
    all_day: payload.all_day ?? false,
    status: (payload.status || "CONFIRMED") as CalDevEvent["status"],
    recurrence_rule: payload.recurrence_rule || "",
    attendees: (payload.attendees || []) as CalDevAttendee[],
    categories: payload.categories || [],
    // Server-assigned identity only. JMAP create returns just { id, uid, etag }:
    // spreading a whole normalized object here used to blank the title/dates.
    ...(serverResponse.id && { id: serverResponse.id }),
    ...(serverResponse.uid && { uid: serverResponse.uid }),
    ...(serverResponse.etag && { etag: serverResponse.etag }),
  };
}
