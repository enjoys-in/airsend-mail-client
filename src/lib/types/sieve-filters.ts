/**
 * Server-side mail filters (settings.sieve_filters): { [filter name]: SieveRule[] }. The API merges the
 * object by name, so a filter is deleted by sending its name with [].
 */

/** The conditions the settings UI builds (the API accepts more). */
export type SieveCondition =
    | { type: "FromContains" | "ToContains" | "SubjectContains"; value: string }
    | { type: "AllOf" | "AnyOf"; conditions: SieveCondition[] }
    | { type: "Not"; condition: SieveCondition }

/** The only actions the API runs. */
export type SieveAction =
    | { type: "MoveToFolder"; value: string }
    | { type: "MarkAsSeen" | "MarkAsUnseen" | "MarkAsAnswered" | "StopProcessing" }

export interface SieveRule {
    name: string
    condition: SieveCondition
    actions: SieveAction[]
    stopProcessing?: boolean
}

export type SieveFilters = Record<string, SieveRule[]>
