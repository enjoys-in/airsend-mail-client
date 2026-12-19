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
        "x-api-key": __config.APP.API_KEY,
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
}

export type McpApiKey = {
    id: string
    name: string
    key_prefix: string
    scope: string
    created_at: string
    last_used_at: string | null
    expires_at: string | null
    expired: boolean
}

export type McpConnection = {
    id: string
    client_name: string
    scope: string
    created_at: string
    last_used_at: string | null
    expires_at: string
}

export type McpInfo = { oauth: boolean; servers: { scope: string; url: string }[] }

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
    decideConsentRequest: (requestId: string, approved: boolean) =>
        http.post<ApiResponse<{ redirect: string }>>(`/api/v1/mcp/authorize/request/${encodeURIComponent(requestId)}`, { approved }),

    listKeys: () => http.get<ApiResponse<McpApiKey[]>>("/api/v1/mcp/keys"),
    createKey: (body: { name: string; scope?: string; expires_in_days?: number }) =>
        http.post<ApiResponse<McpApiKey & { key: string }>>("/api/v1/mcp/keys", body),
    revokeKey: (id: string) => http.delete<ApiResponse<null>>(`/api/v1/mcp/keys/${encodeURIComponent(id)}`),

    listConnections: () => http.get<ApiResponse<McpConnection[]>>("/api/v1/mcp/connections"),
    revokeConnection: (id: string) => http.delete<ApiResponse<null>>(`/api/v1/mcp/connections/${encodeURIComponent(id)}`),
}
