import React, { Suspense } from "react";
import type { Metadata } from "next";
import { privateMetadata } from "@/lib/meta/MetaTags";
import { getHostBranding } from "@/lib/branding/server";
import { LoginScreen, safeUrl, type LoginBrand } from "@/components/branded-login/branded-login";
import { LoginForm } from "./(version-2)/_components/auth/login-form";

/**
 * Sign in. On AirSend's own hosts: AirSend's login. On an organization's custom webmail address (a host that isn't
 * AirSend's, CNAME to custom.airsend.in): the same login in the organization's look, read from the API's public
 * branding endpoint (lib/branding/server.ts). Any problem there (404, old API, timeout) means AirSend's login.
 */
export async function generateMetadata(): Promise<Metadata> {
  const found = await getHostBranding();
  if (!found) return privateMetadata("Sign in");
  const favicon = safeUrl(found.branding.favicon_url);
  const name = found.org.name || found.branding.title || "Webmail";
  return {
    ...privateMetadata(),
    title: { absolute: `Sign in · ${name}` },
    applicationName: name,
    // The organization's page: nothing of AirSend's in link previews
    openGraph: null,
    twitter: null,
    ...(favicon ? { icons: { icon: favicon, shortcut: favicon, apple: favicon } } : {}),
  };
}

const page = async () => {
  const found = await getHostBranding();
  const brand: LoginBrand | null = found ? { orgName: found.org.name, branding: found.branding, poweredBy: found.powered_by } : null;

  return (
    <LoginScreen brand={brand}>
      <Suspense fallback={null}>
        <LoginForm brand={brand} />
      </Suspense>
    </LoginScreen>
  );
};

export default page;
