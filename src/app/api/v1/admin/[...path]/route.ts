import { NextRequest, NextResponse } from "next/server"
import { __config } from "@/constants/config"
import { adminProxyTarget } from "@/lib/api/admin-proxy-path"

export const dynamic = "force-dynamic"

/**
 * h-panel admin calls (/api/v1/admin/*) go through the Next server, which adds the API key the API
 * asks for on that route group, so the key is never sent to the browser. The API still checks the
 * admin token on every call; this route only forwards it.
 */

/** Request headers passed on to the API. */
const FORWARD_REQUEST = [
    "accept",
    "authorization",
    "content-type",
    "user-agent",
    "x-app-name",
    "x-app-version",
    "x-mailbox-email",
    "x-plain-credentials",
    "x-tenant-id",
]
/** Response headers passed back to the browser. */
const FORWARD_RESPONSE = ["cache-control", "content-disposition", "content-type", "etag", "last-modified"]
/** Session cookies the API reads (the same ones serverAxios forwards). */
const SESSION_COOKIES = ["admin_access_token", "access_token"]

async function forward(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
    const baseUrl = __config.APP.BASE_URL || ""
    if (!baseUrl) return NextResponse.json({ message: "API base URL not configured" }, { status: 500 })

    const { path } = await params
    const target = adminProxyTarget(baseUrl, path ?? [], req.nextUrl.search)
    if (!target) return NextResponse.json({ success: false, message: "Invalid path" }, { status: 400 })

    const headers = new Headers()
    for (const name of FORWARD_REQUEST) {
        const value = req.headers.get(name)
        if (value) headers.set(name, value)
    }
    const cookies = SESSION_COOKIES.flatMap((name) => {
        const value = req.cookies.get(name)?.value
        return value ? [`${name}=${value}`] : []
    })
    if (cookies.length > 0) headers.set("cookie", cookies.join("; "))
    const clientIp = req.headers.get("x-forwarded-for")
    if (clientIp) headers.set("x-forwarded-for", clientIp)
    headers.set("x-api-key", __config.APP.API_KEY)

    const hasBody = req.method !== "GET" && req.method !== "HEAD"
    let upstream: Response
    try {
        upstream = await fetch(target, {
            method: req.method,
            headers,
            body: hasBody ? await req.arrayBuffer() : undefined,
            redirect: "manual",
            cache: "no-store",
        })
    } catch {
        return NextResponse.json({ success: false, message: "Could not reach the API" }, { status: 502 })
    }

    const responseHeaders = new Headers()
    for (const name of FORWARD_RESPONSE) {
        const value = upstream.headers.get(name)
        if (value) responseHeaders.set(name, value)
    }
    return new NextResponse(upstream.status === 204 || upstream.status === 304 ? null : await upstream.arrayBuffer(), {
        status: upstream.status,
        headers: responseHeaders,
    })
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE }
