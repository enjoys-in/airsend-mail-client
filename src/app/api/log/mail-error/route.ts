import { NextRequest, NextResponse } from "next/server"
import { __config } from "@/constants/config"

export const dynamic = "force-dynamic"

/**
 * POST /api/log/mail-error {message_id, folder, error}: a mail the viewer could not load, sent to the
 * team's Telegram chat. Signed-in users only (the API verifies the token), a few reports per user, and
 * never any mail content. Does nothing when TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID are unset.
 */

const LIMIT = 10
const WINDOW_MS = 10 * 60 * 1000
const recent = new Map<string, number[]>()

function allow(user: string): boolean {
    const now = Date.now()
    const times = (recent.get(user) ?? []).filter((t) => now - t < WINDOW_MS)
    if (times.length >= LIMIT) {
        recent.set(user, times)
        return false
    }
    times.push(now)
    recent.set(user, times)
    if (recent.size > 10_000) {
        for (const [key, list] of recent) if (list.every((t) => now - t >= WINDOW_MS)) recent.delete(key)
    }
    return true
}

/** Plain, short, single-line text. */
function clean(value: unknown, max: number): string {
    if (typeof value !== "string") return ""
    return value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max)
}

/** The signed-in user's email, as the API sees the token; null when it is not valid. */
async function verifiedUser(req: NextRequest): Promise<string | null> {
    const baseUrl = (__config.APP.BASE_URL || "").replace(/\/+$/, "")
    const token = req.cookies.get("access_token")?.value || req.headers.get("authorization")?.replace(/^Bearer\s+/i, "")
    if (!baseUrl || !token) return null
    try {
        const res = await fetch(`${baseUrl}/auth/verify`, {
            headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
            cache: "no-store",
        })
        if (!res.ok) return null
        const data = await res.json()
        const email = data?.success && data?.result?.valid ? data.result.user?.email : null
        return typeof email === "string" && email ? email.toLowerCase() : null
    } catch {
        return null
    }
}

export async function POST(req: NextRequest) {
    const botToken = process.env.TELEGRAM_BOT_TOKEN
    const chatId = process.env.TELEGRAM_CHAT_ID
    if (!botToken || !chatId) return new NextResponse(null, { status: 204 })

    const user = await verifiedUser(req)
    if (!user) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
    if (!allow(user)) return NextResponse.json({ message: "Too many reports" }, { status: 429 })

    const body = await req.json().catch(() => null)
    const messageId = clean(body?.message_id, 200)
    const folder = clean(body?.folder, 100)
    const error = clean(body?.error, 300)
    if (!messageId) return NextResponse.json({ message: "message_id is required" }, { status: 400 })

    const now = new Date()
    const text =
        `Airsend Email Logs-${now.toLocaleDateString("en-IN")} ${now.toLocaleTimeString("en-IN")}\n\n` +
        `⚠️ Message:Error fetching encoded mail with ID ${messageId} (folder: ${folder || "?"}): ${error || "Unknown error"}`
    try {
        // Plain text (no parse_mode), so nothing in the fields is read as markup
        await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
        })
    } catch {
        // best effort
    }
    return new NextResponse(null, { status: 204 })
}
