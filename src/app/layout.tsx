import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import NextTopLoader from 'nextjs-toploader';

import { cn } from "@/lib/utils";
import { TooltipProvider } from "@/components/ui/tooltip";
import { IndexDbProvider } from "@/context/IndexDbContext";

import StoreProvider from "@/components/layout/StoreProvider";
import AuthSyncListener from "@/components/layout/AuthSyncListener";
import { RuntimeConfigProvider } from "@/components/RuntimeConfigProvider";
import { Plus_Jakarta_Sans } from "next/font/google";

import { ServiceWorker } from "@/components/shared/ServiceWorker";
import type { Viewport } from "next";
import { createMetadata } from "@/lib/meta/MetaTags";
import { JsonLd, jsonLd } from "@/lib/meta/json-ld";
import { SiteConfig } from "@/constants/site";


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
};


export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const runtimeConfigJson = JSON.stringify({
    APP_ENV: process.env.APP_ENV || "",
    APP_URL: process.env.APP_URL || "",
    API_KEY: process.env.API_KEY || "",
    CALDEV_URL: process.env.CALDEV_URL || "",
    WORKSPACE_API_URL: process.env.WORKSPACE_API_URL || "",
    TASKS_API_URL: process.env.TASKS_API_URL || "http://localhost:1337",
    FILES_API_URL: process.env.FILES_API_URL || "http://localhost:1284",
    TASKS_TURNSTILE_SITE_KEY: process.env.TASKS_TURNSTILE_SITE_KEY || "",
    MEET_API_URL: process.env.MEET_API_URL || "http://localhost:8085",
    MEET_URL: "https://meet.airsend.in",
    TENOR_API_KEY: process.env.TENOR_API_KEY || "",
  }).replace(/</g, "\\u003c")

  return (
    <html lang="en" suppressHydrationWarning>
      <body className={cn(jakarta.className,)} suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: `window.__RUNTIME_CONFIG__=${runtimeConfigJson}` }} />
        <JsonLd data={jsonLd} />
        <NextTopLoader color="#5a61ff" />
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          disableTransitionOnChange
        >
          {/* <PingletWidget /> */}
          <RuntimeConfigProvider
            appSecret={process.env.APP_SECRET || ""}
            encryptionKey={process.env.ENCRYPTION_KEY || ""}
          >
            <StoreProvider>
              <AuthSyncListener />
              <IndexDbProvider>
                <TooltipProvider delayDuration={0}>{children}</TooltipProvider>
              </IndexDbProvider>
              {/* Inside the store: the support chat reads the signed-in user from it. */}
              <ServiceWorker />
            </StoreProvider>
          </RuntimeConfigProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
