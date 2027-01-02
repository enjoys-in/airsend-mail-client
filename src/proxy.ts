import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { jwtDecode, JwtPayload } from 'jwt-decode'
import { IUser, ROLE } from './lib/types/user.interface';
import { validateTokenExpiry } from './lib/utils';
import { resolveSafeRedirect, withToken } from './lib/safe-redirect';
import { featureForPath } from './lib/feature-gate';

const regex = /^\/u\/(.+)/;
const hPanelRegex = /^\/h-panel\/(.+)/;

export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;
    const access_token = request.cookies.get('access_token')?.value;
    const isValidToken = access_token ? validateTokenExpiry(access_token) : false;

    const isLoginPage = pathname === '/v2';

    // Single sign-on comes back here with a one-time code in the address: it must never leave in a Referer
    // (the page also clears it from the address bar at once). Signed in or not, the page itself decides.
    if (pathname === '/v2/sso/callback') {
        const response = NextResponse.next();
        response.headers.set('Referrer-Policy', 'no-referrer');
        response.headers.set('Cache-Control', 'no-store');
        return response;
    }
    const isProtectedPath = pathname.startsWith('/v2/u');

    // Case 1: Logged in user with VALID token accessing login page — redirect to dashboard
    if (isValidToken && isLoginPage) {
        // Another AirSend product sent the user here to sign in (?redirect= / ?return_to=). Already
        // signed in, so go straight back to it instead of opening the mailbox.
        const target = resolveSafeRedirect(
            request.nextUrl.searchParams.get('redirect') || request.nextUrl.searchParams.get('return_to'),
            request.nextUrl.origin,
        );
        if (target) {
            return NextResponse.redirect(withToken(target, access_token));
        }
        return NextResponse.redirect(new URL('/v2/u/mail', request.url));
    }

    // Case 2: No token OR expired token, accessing protected page — redirect to login
    if (!isValidToken && isProtectedPath) {
        const response = NextResponse.redirect(new URL('/v2', request.url));
        // Clear the expired cookie server-side to prevent redirect loop
        if (access_token) {
            response.cookies.delete('access_token');
        }
        return response;
    }

    if (isValidToken && isProtectedPath) {
        return NextResponse.next();
    }

    // Tasks / Files / Workspace pages need a workspace scope. This is the cheap early rejection on the token's
    // own claims (no scopes at all -> 403 access-denied page); the layout and the API proxies re-check the
    // fresh scopes from `/me`, which can be newer than this token.
    const gatedFeature = featureForPath(pathname);
    if (gatedFeature) {
        if (!isValidToken) {
            const response = NextResponse.redirect(new URL('/v2', request.url));
            if (access_token) response.cookies.delete('access_token');
            return response;
        }
        let scopes: string[] | undefined;
        try {
            scopes = (jwtDecode(access_token as string) as { workspace?: { scopes?: string[] } }).workspace?.scopes;
        } catch {
            scopes = undefined;
        }
        if (!scopes || scopes.length === 0) {
            const denied = new URL('/v2/access-denied', request.url);
            denied.searchParams.set('feature', gatedFeature);
            return NextResponse.rewrite(denied, { status: 403 });
        }
        return NextResponse.next();
    }

    const hPanelPath = ['/h-panel'];
    // if (pathname.startsWith("/h-panel")) {
    //     return NextResponse.redirect(new URL("/maintainance", request.nextUrl));
    // }

    const admin_access_token = request.cookies.get('admin_access_token')?.value || undefined;

    const admin = admin_access_token ? (jwtDecode(admin_access_token as string) as IUser & JwtPayload) || undefined : undefined;

    if ((!admin_access_token || admin?.role !== ROLE.ADMIN) && hPanelRegex.test(pathname)) {
        return NextResponse.redirect(new URL('/h-panel', request.nextUrl));
    }
    if (admin_access_token && validateTokenExpiry(admin_access_token) && admin?.role === ROLE.ADMIN && hPanelPath.includes(pathname)) {
        return NextResponse.redirect(new URL('/h-panel/dashboard', request.nextUrl));
    }

    return NextResponse.next();
}

// Configure the middleware to match only routes that need auth checks
export const config = {
    matcher: [
        '/u/:path*',
        '/v2/:path*',
        '/h-panel/:path*',
    ],
}
