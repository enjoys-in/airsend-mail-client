import * as crypto from "crypto"
import { cookies } from "next/headers"
import { NextRequest, NextResponse } from "next/server"
import { validateTokenExpiry } from "@/lib/utils"

export async function POST(req: NextRequest) {
    // Signed-in sessions only (same token check as the route proxy in src/proxy.ts).
    const cookieStore = await cookies()
    const token =
        cookieStore.get("access_token")?.value ||
        cookieStore.get("admin_access_token")?.value
    if (!token || !validateTokenExpiry(token)) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { payload } = await req.json().catch(() => ({ payload: undefined }))
    if (typeof payload !== "string") {
        return NextResponse.json({ error: "invalid payload" }, { status: 400 })
    }
    const secret = process.env.APP_SECRET || ""
    const hmac = crypto.createHmac("sha512", secret).update(payload)
    return NextResponse.json(
        { signature: hmac.digest("hex") },
        { headers: { "Cache-Control": "no-store" } },
    )
}
