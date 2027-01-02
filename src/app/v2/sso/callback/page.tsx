import React, { Suspense } from "react";
import type { Metadata } from "next";
import { privateMetadata } from "@/lib/meta/MetaTags";
import { getHostBranding } from "@/lib/branding/server";
import { LoginScreen, type LoginBrand } from "@/components/branded-login/branded-login";
import { SsoCallback } from "./_components/sso-callback";

/**
 * Where the identity provider's sign-in comes back (the API redirects here with ?code= or ?error=; path
 * SSO_WEB_RETURN_PATH, default /v2/sso/callback). The one-time code is exchanged for the normal sign-in answer, which
 * then continues exactly like a password sign-in. Same look as the sign-in page (the organization's on its custom
 * webmail address). No referrer leaves this page (proxy.ts also sends the header).
 */
export const metadata: Metadata = { ...privateMetadata("Signing in"), referrer: "no-referrer" };

export default async function SsoCallbackPage() {
  const found = await getHostBranding();
  const brand: LoginBrand | null = found ? { orgName: found.org.name, branding: found.branding, poweredBy: found.powered_by } : null;

  return (
    <LoginScreen brand={brand}>
      <Suspense fallback={null}>
        <SsoCallback brand={brand} />
      </Suspense>
    </LoginScreen>
  );
}
