import axios from "axios"
import Cookies from "js-cookie"
import { __config } from "@/constants/config"
import type { ApiResponse } from "../types"

/**
 * airsend-api calls for MCP (AI connectors): the OAuth consent page and Settings → AI connectors.
 *
 * Its own axios instance on purpose: the shared one sends every 401 to /v2 and drops where the
 * user was, which would lose a pending consent request. Callers handle 401 (see signInUrl).
 */
const http = axios.create({
    baseURL: __config.APP.BASE_URL,
    withCredentials: true,
    headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-App-Version": "1.0.0",
        "X-App-Name": "AirSend",
    },
})

http.interceptors.request.use((config) => {
    const token = Cookies.get("access_token") || (typeof window !== "undefined" ? localStorage.getItem("access_token") : null)
    if (token && !config.headers["Authorization"]) config.headers["Authorization"] = `Bearer ${token}`
    return config
})

export type McpConsentRequest = {
    client_name: string
    redirect_uri: string
    redirect_host: string
    scope: string
    resource: string
    email?: string
    /** Mail permissions, or for "api" (Sign in with AirSend) the API scopes asked for; empty for calendar. */
    permissions?: McpPermission[]
    /** A built-in Airsend app (AirSend Desktop, AirSend Mobile), not a self-registered client */
    first_party?: boolean
    login_hint?: string
}

/** A mail permission an MCP credential can carry (mail.read, mail.compose, mail.send, mail.organize, mail.delete). */
export type McpPermission = { id: string; label: string; description: string; default: boolean }

export type McpScope = "mail" | "calendar"

/** Shown when the server sends no list (same ids and defaults as the API: read-only). */
export const DEFAULT_MAIL_PERMISSIONS: McpPermission[] = [
    { id: "mail.read", label: "Read mail", description: "List and read mail and folders", default: true },
    { id: "mail.compose", label: "Write drafts", description: "Create and change drafts", default: false },
    { id: "mail.send", label: "Send mail", description: "Send and reply to mail", default: false },
    { id: "mail.organize", label: "Organize", description: "Mark, star, move, archive and label mail", default: false },
    { id: "mail.delete", label: "Move to trash", description: "Move mail to the trash (never deletes for good)", default: false },
]

export type McpApiKey = {
    id: string
    name: string
    key_prefix: string
    scope: string
    created_at: string
    last_used_at: string | null
    expires_at: string | null
    expired: boolean
    /** Mail keys: what the key may do. Calendar keys carry [] (full calendar access). */
    permissions?: string[]
}

export type McpConnection = {
    id: string
    client_name: string
    scope: string
    created_at: string
    last_used_at: string | null
    expires_at: string
    permissions?: string[]
}

export type McpInfo = {
    /**
     * Whether this account may use the servers in `scopes` (the mail server): its organization may have turned mail or
     * MCP off, and guests never may. The API then refuses new keys and connections for those scopes; calendar keys,
     * revoking and the activity stay available. Null when the API could not tell.
     */
    access?: { allowed: boolean; reason: string | null; scopes?: string[] } | null
    oauth: boolean
    servers: { scope: string; url: string }[]
    mail_permissions?: McpPermission[]
}

/** One MCP tool call (no bodies or subjects are kept). */
export type McpActivityItem = {
    id: string
    created_at: string
    tool: string
    outcome: "ok" | "denied" | "error" | "rate_limited"
    credential_kind: "api_key" | "oauth" | "keypal"
    /** A key id or a connection id from the lists. */
    credential_id: string | null
    client_name: string | null
    message_ids: string[]
    recipients_count: number | null
    ip: string | null
    user_agent: string | null
    duration_ms: number | null
}

export type McpActivityPage = { items: McpActivityItem[]; next_before: string | null; retention_days: number }

/** The login page, coming back to `path` after signing in. */
export function signInUrl(path: string): string {
    return `/v2?redirect=${encodeURIComponent(path)}`
}

export function isUnauthorized(err: unknown): boolean {
    return axios.isAxiosError(err) && err.response?.status === 401
}

export function errorMessage(err: unknown, fallback = "Something went wrong"): string {
    if (axios.isAxiosError(err)) return (err.response?.data as { message?: string } | undefined)?.message || fallback
    return fallback
}

export const McpApi = {
    info: () => http.get<ApiResponse<McpInfo>>("/api/v1/mcp/info"),

    getConsentRequest: (requestId: string) =>
        http.get<ApiResponse<McpConsentRequest>>(`/api/v1/mcp/authorize/request/${encodeURIComponent(requestId)}`),
    /** permissions: the mail permissions the user allowed (left out: read-only). */
    decideConsentRequest: (requestId: string, approved: boolean, permissions?: string[]) =>
        http.post<ApiResponse<{ redirect: string }>>(
            `/api/v1/mcp/authorize/request/${encodeURIComponent(requestId)}`,
            approved && permissions ? { approved, permissions } : { approved },
        ),

    listKeys: () => http.get<ApiResponse<McpApiKey[]>>("/api/v1/mcp/keys"),
    /** permissions (mail only): left out or [] gives read-only. */
    createKey: (body: { name: string; scope?: McpScope; expires_in_days?: number; permissions?: string[] }) =>
        http.post<ApiResponse<McpApiKey & { key: string }>>("/api/v1/mcp/keys", body),
    revokeKey: (id: string) => http.delete<ApiResponse<null>>(`/api/v1/mcp/keys/${encodeURIComponent(id)}`),

    listConnections: () => http.get<ApiResponse<McpConnection[]>>("/api/v1/mcp/connections"),
    revokeConnection: (id: string) => http.delete<ApiResponse<null>>(`/api/v1/mcp/connections/${encodeURIComponent(id)}`),

    /** Newest first; pass next_before as `before` for the page after. */
    activity: (before?: string, limit = 50) =>
        http.get<ApiResponse<McpActivityPage>>("/api/v1/mcp/activity", { params: { limit, ...(before ? { before } : {}) } }),
}
