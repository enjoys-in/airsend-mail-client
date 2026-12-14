import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import axios from "axios";
import { __config } from "@/constants/config";
import { Security } from "@/lib/security";

export const dynamic = "force-dynamic";

const security = new Security();

/**
 * Server-side proxy that fetches the TOTP setup QR PNG directly from the backend.
 * Keeps the TOTP secret and otpauth:// URI completely out of browser JSON responses and DOM.
 */
export async function GET(req: NextRequest) {
    try {
        const baseUrl = (__config.APP.BASE_URL || "").replace(/\/+$/, "");
        if (!baseUrl) {
            return NextResponse.json({ message: "API base URL not configured" }, { status: 500 });
        }

        const mfaToken = req.nextUrl.searchParams.get("mfa_token")?.trim();
        const cookieStore = await cookies();
        const userToken = cookieStore.get("access_token")?.value;

        const targetUrl = mfaToken
            ? `${baseUrl}/api/v1/auth/totp/setup-qr?mfa_token=${encodeURIComponent(mfaToken)}`
            : `${baseUrl}/api/v1/security/totp/qr`;

        if (!mfaToken && !userToken) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }

        const signature = await security.GenerateSignature("GET", targetUrl, undefined);
        const headers: Record<string, string> = {
            "X-App-Version": "1.0.0",
            "X-App-Name": "AirSend",
            "x-api-key": __config.APP.API_KEY,
            "X-Signature": signature,
            Accept: "image/png",
        };
        if (userToken && !mfaToken) {
            headers["Authorization"] = `Bearer ${userToken}`;
            headers["Cookie"] = `access_token=${userToken}`;
        }

        const upstream = await axios.get(targetUrl, {
            headers,
            responseType: "arraybuffer",
            validateStatus: () => true,
        });

        if (upstream.status !== 200) {
            return NextResponse.json(
                { message: "Could not load authenticator QR code" },
                { status: upstream.status || 400 },
            );
        }

        return new NextResponse(upstream.data, {
            status: 200,
            headers: {
                "Content-Type": "image/png",
                "Cache-Control": "no-store, no-cache, must-revalidate, private",
                Pragma: "no-cache",
            },
        });
    } catch {
        return NextResponse.json({ message: "Failed to fetch QR code" }, { status: 500 });
    }
}
