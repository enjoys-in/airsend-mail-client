"use client";

import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import { QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { usePendingSettled } from "@tasks/_components/common/route-guard";
import { InstanceNameSync } from "@tasks/_components/instance-name/instance-name-sync";
import { useAuth } from "@tasks/_components/providers/auth-provider/hooks/use-auth";
import { SequenceHint } from "@tasks/_components/shortcuts/sequence-hint";
import { ShortcutsPanel } from "@tasks/_components/shortcuts/shortcuts-panel";
import { ErrorBoundary } from "@tasks/_components/ui/error-boundary";
import { ToastProvider } from "@tasks/_components/ui/toast";
import { captureCheckoutIntent } from "@tasks/_lib/checkout-intent";
import { AppI18nProvider } from "@tasks/_lib/i18n/provider";
import { restoreQueryCache, startQueryPersistence } from "@tasks/_lib/query-persist";
import { ShortcutListener } from "@tasks/_lib/shortcuts/shortcut-listener";
import { setTasksSidebarReady } from "@tasks/_lib/sidebar-slot";
import queryClient from "@tasks/_query-client";
import AuthProvider from "./auth-provider";
import { ThemeProvider } from "./theme-provider";

// Capture a pricing-page `?checkout=<plan>-<interval>` deep link before the first page redirects
// and drops it (sign-up → onboarding → workspace).
captureCheckoutIntent();

// Seeds the query cache from IndexedDB before the pages mount, so lists and boards paint from the last visit and
// refresh in the background (restored queries refetch once on mount, see the query client). The user id keys the
// snapshot, and it is cleared with the other workspace data on sign-out.
function RestoredCache({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    if (!userId) {
      setRestored(true);
      return;
    }
    let cancelled = false;
    void restoreQueryCache(queryClient, userId).finally(() => {
      if (!cancelled) setRestored(true);
    });
    const stop = startQueryPersistence(queryClient, userId);
    return () => {
      cancelled = true;
      stop();
    };
  }, [userId]);

  return restored ? children : null;
}

// Tells the AirSend sidebar panel the first page has settled, so its skeleton can go away (an empty
// panel afterwards means "this page has no sidebar"). Reset when Tasks unmounts.
function SidebarReadySignal() {
  const settled = usePendingSettled();
  useEffect(() => {
    if (settled) setTasksSidebarReady(true);
  }, [settled]);
  useEffect(() => () => setTasksSidebarReady(false), []);
  return null;
}

// Root boundary fallback: shows a generic message and a refresh button,
// without rendering the raw error.message.
function RootCrashFallback({
  resetError,
}: {
  error: Error;
  resetError: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-svh items-center justify-center bg-background p-6">
      <div className="max-w-md text-center">
        <h1 className="text-2xl font-semibold text-foreground">
          {t("common:error.title")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("common:error.description")}
        </p>
        <button
          type="button"
          onClick={resetError}
          className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          {t("common:error.refreshPage")}
        </button>
      </div>
    </div>
  );
}

/** Everything the Tasks pages share: query cache, session, theme, translations, shortcuts, toasts. */
export default function TasksApp({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary fallback={RootCrashFallback}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <AppI18nProvider>
              <ShortcutListener />
              <RestoredCache>
                <ToastProvider position="bottom-right">
                  <InstanceNameSync />
                  <div className="flex h-svh w-full flex-row overflow-x-hidden overflow-y-hidden bg-background scrollbar-thin scrollbar-thumb-border scrollbar-track-muted">
                    {children}
                  </div>
                  <SidebarReadySignal />
                </ToastProvider>
              </RestoredCache>
              <ShortcutsPanel />
              <SequenceHint />
            </AppI18nProvider>
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
