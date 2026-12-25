"use client";

import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import { QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { usePendingSettled } from "../common/route-guard";
import { InstanceNameSync } from "../instance-name/instance-name-sync";
import { useAuth } from "./auth-provider/hooks/use-auth";
import { SequenceHint } from "../shortcuts/sequence-hint";
import { ShortcutsPanel } from "../shortcuts/shortcuts-panel";
import { ErrorBoundary } from "../ui/error-boundary";
import { ToastProvider } from "../ui/toast";
import { captureCheckoutIntent } from "../../_lib/checkout-intent";
import { AppI18nProvider } from "../../_lib/i18n/provider";
import {
  isRestoreStarted,
  restoreQueryCacheOnce,
  startQueryPersistence,
} from "../../_lib/query-persist";
import { ShortcutListener } from "../../_lib/shortcuts/shortcut-listener";
import { setTasksSidebarReady } from "../../_lib/sidebar-slot";
import queryClient from "../../_query-client";
import AuthProvider from "./auth-provider";
import { StoredScopeContext, type useLoadStoredScope } from "./stored-scope";
import { ThemeProvider } from "./theme-provider";

// Capture a pricing-page `?checkout=<plan>-<interval>` deep link before the first page redirects
// and drops it (sign-up → onboarding → workspace).
captureCheckoutIntent();

// Lists and boards paint from the last visit. On a return visit the stored identity provider has already started
// restoring them from IndexedDB (while the stylesheet loaded), and the pages don't wait for it: whatever the API
// answers first wins, restored queries refetch once on mount (see the query client). Without a stored identity (first
// visit since it was introduced, or another user) the restore is awaited here as before, so the pages still open from
// the snapshot instead of skeletons. The user id keys the snapshot; another user's is never read.
function RestoredCache({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const startedEarly = useMemo(() => !userId || isRestoreStarted(userId), [userId]);
  const [settled, setSettled] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void restoreQueryCacheOnce(queryClient, userId).finally(() => {
      if (!cancelled) setSettled(userId);
    });
    const stop = startQueryPersistence(queryClient, userId);
    return () => {
      cancelled = true;
      stop();
    };
  }, [userId]);

  return startedEarly || settled === userId ? children : null;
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

/** Everything the Tasks pages share: stored identity, query cache, session, theme, translations, shortcuts, toasts. */
export default function TasksApp({
  stored,
  children,
}: {
  /** The stored identity read by the layout (see `useLoadStoredScope`). */
  stored: ReturnType<typeof useLoadStoredScope>;
  children: ReactNode;
}) {
  return (
    <ErrorBoundary fallback={RootCrashFallback}>
      <StoredScopeContext.Provider value={stored}>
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
      </StoredScopeContext.Provider>
    </ErrorBoundary>
  );
}
