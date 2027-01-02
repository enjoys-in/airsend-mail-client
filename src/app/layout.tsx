import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import NextTopLoader from 'nextjs-toploader';

import { cn } from "@/lib/utils";
import { TooltipProvider } from "@/components/ui/tooltip";
import { IndexDbProvider } from "@/context/IndexDbContext";

import StoreProvider from "@/components/layout/StoreProvider";
import AuthSyncListener from "@/components/layout/AuthSyncListener";
import { Plus_Jakarta_Sans } from "next/font/google";

import { ServiceWorker } from "@/components/shared/ServiceWorker";
import type { Viewport } from "next";
import { createMetadata } from "@/lib/meta/MetaTags";
import { JsonLd, jsonLd } from "@/lib/meta/json-ld";
import { SiteConfig } from "@/constants/site";
import { AppearanceBridge } from "@/components/themes/appearance-bridge";
import { THEME_BOOT_SCRIPT } from "@/lib/themes/appearance";


// Variable font: every weight 200-800 is available. (It used to load 600 only, which made all text render semibold.)
const jakarta = Plus_Jakarta_Sans({
  style: ['normal'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-jakarta'
});


export const metadata = createMetadata();

// Browser UI colour (Android Chrome, Safari) and the stripe colour of Discord embeds, which reads `theme-color`.
export const viewport: Viewport = {
  themeColor: SiteConfig.themeColor,
  // Android: the on-screen keyboard shrinks the page, so message boxes pinned to the bottom stay above it
  interactiveWidget: "resizes-content",
};


export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const runtimeConfigJson = JSON.stringify({
    APP_ENV: process.env.APP_ENV || "",
    APP_URL: process.env.APP_URL || "",
    CALDEV_URL: process.env.CALDEV_URL || "",
    WORKSPACE_API_URL: process.env.WORKSPACE_API_URL || "",
    TASKS_API_URL: process.env.TASKS_API_URL || "http://localhost:1337",
    FILES_API_URL: process.env.FILES_API_URL || "http://localhost:1284",
    TASKS_TURNSTILE_SITE_KEY: process.env.TASKS_TURNSTILE_SITE_KEY || "",
    MEET_API_URL: process.env.MEET_API_URL || "http://localhost:8085",
    MEET_URL: process.env.MEET_URL || "https://meet.airsend.in",
    TENOR_API_KEY: process.env.TENOR_API_KEY || "",
    // Other hosts of this deployment that are AirSend's own (no custom-webmail branding there): lib/branding/own-hosts.ts
    AIRSEND_OWN_HOSTS: process.env.AIRSEND_OWN_HOSTS || "",
  }).replace(/</g, "\\u003c")

  return (
    <html lang="en" suppressHydrationWarning>
      <body className={cn(jakarta.className,)} suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: `window.__RUNTIME_CONFIG__=${runtimeConfigJson}` }} />
        {/* The chosen color theme before the first paint (lib/themes/appearance) */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <JsonLd data={jsonLd} />
        <NextTopLoader color="#5a61ff" />
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          disableTransitionOnChange
        >
          {/* <PingletWidget /> */}
          <AppearanceBridge />
          <StoreProvider>
            <AuthSyncListener />
            <IndexDbProvider>
              <TooltipProvider delayDuration={0}>{children}</TooltipProvider>
            </IndexDbProvider>
            {/* Inside the store: the support chat reads the signed-in user from it. */}
            <ServiceWorker />
          </StoreProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
