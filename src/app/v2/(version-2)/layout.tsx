"use client"
import React, { ReactNode, Suspense, } from "react";

import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { Spinner } from "@/components/common/spinner";
import SocketContextProvider from "@/context/SocketContext";
import NewMailRecived from "@/components/common/new-mail-recived";
import MailboxListsSync from "@/components/common/MailboxListsSync";
import SystemNoticesSync from "@/components/system-notifications/SystemNoticesSync";
import NotificationRequest from "@/components/common/permissionNotification";
import DesktopLayoutV2 from "./_components/desktop-layout";
import { CalendarProvider } from "./(home)/calender/_components/event-calendar/calendar-context";
import { useCalDevSync } from "./(home)/calender/_lib/use-caldev-sync";
import { MobileLayoutV2 } from "./_components/mobile-layout";
import { fetchCurrentUser, restoreCachedProfile } from "@/store/slices/account";
import { hydrateSettingsFromIdb, syncUserSettings } from "@/lib/api/sync-user-settings";
import { setMid, setEmail } from "@/lib/api/auth-state";
import SentMailToast from "@/components/common/sent-mail";
import CustomWidget from "@/components/common/custom-widget";
import { useIsMobile } from "@/hooks/use-mobile";
import { useContactsSync } from "@/hooks/use-contacts-sync";
import { usePathname } from "next/navigation";
import { useFeatureAccess } from "@/hooks/use-feature-access";
import { featureForPath } from "@/lib/feature-gate";
import { AccessDenied } from "./_components/access-denied";
import { V2PageTitle } from "./_components/v2-page-title";
import { PhoneProvider } from "./(home)/workspace/phone/_lib/phone-context";
import MeetingWaitingRoom from "./(home)/workspace/_components/MeetingWaitingRoom";
import PresenceSync from "./(home)/workspace/_components/PresenceSync";
import UploadCenter from "@/components/uploads/UploadCenter";
import LinkConfirmDialog from "@/components/mail/LinkConfirmDialog";
import { ComposerWindows } from "./_components/mail/composeMail";

// NOTE: this must be a layout (not a template). A template remounts on every
// navigation, which disconnected the socket, re-fetched the user/settings and
// remounted the whole sidebar on each click.
function MainLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch()
  // Mount page content in only ONE of the two layouts. Rendering `children`
  // in both (and hiding one with CSS) mounted every page twice: double API
  // calls, double Dexie queries and duplicate window event listeners.
  // Defaults to desktop before mount (same as the md breakpoint).
  const isMobile = useIsMobile()
  const pathname = usePathname()
  const { canAccessTasks, canAccessFiles, canAccessWorkspace, profileReady } = useFeatureAccess()
  const mid = useAppSelector((s) => s.accounts?.currAccount?.mid);
  const email = useAppSelector((s) => s.accounts?.currAccount?.email);
  const profileLoaded = useAppSelector((s) => s.accounts?.profileLoaded);
  const profileFromCache = useAppSelector((s) => s.accounts?.profileFromCache);
  const accountError = useAppSelector((s) => s.accounts?.error);
  const accountErrorStatus = useAppSelector((s) => s.accounts?.errorStatus);

  const loadAccountAndSettings = React.useCallback(() => {
    dispatch(fetchCurrentUser());
    syncUserSettings();
  }, [dispatch]);

  // The stored profile renders the app at once (mail list, folders, settings are keyed by its
  // account); /profile and the settings API answer meanwhile and replace it.
  React.useEffect(() => {
    dispatch(restoreCachedProfile());
  }, [dispatch]);

  React.useEffect(() => {
    loadAccountAndSettings();
  }, [loadAccountAndSettings]);

  // Settings stored on this device, until the API's answer replaces them
  React.useEffect(() => {
    if (email) void hydrateSettingsFromIdb(email);
  }, [email]);

  // Keep module-level auth state in sync with Redux
  React.useEffect(() => {
    setMid(mid ?? null);
    setEmail(email ?? null);
  }, [mid, email]);

  // Calendar data + live stream for the whole app (mailbox "Upcoming meetings",
  // calendar page). Declared after the auth-state effect so X-Tenant-ID is set first.
  useCalDevSync();
  // The address books, for the composer's To, Cc and Bcc (Settings → Contacts)
  useContactsSync(email, mid);
  // Tasks, Files and Workspace need a scope in the profile (`/me`). Without one the page is replaced by an
  // access-denied screen (the icon is hidden too, and the API proxies refuse the calls).
  const gatedFeature = featureForPath(pathname)
  const allowedByFeature = { tasks: canAccessTasks, files: canAccessFiles, workspace: canAccessWorkspace }
  const pageContent: ReactNode = !gatedFeature
    ? children
    : !profileReady
      ? <Spinner />
      : allowedByFeature[gatedFeature]
        ? children
        : <AccessDenied feature={gatedFeature} />

  const content = (
    <PhoneProvider enabled={canAccessWorkspace}>
    <SocketContextProvider>
      <CustomWidget
        waitForReady
        ready={profileLoaded || profileFromCache}
        failed={Boolean(accountError && accountErrorStatus !== 401 && !profileFromCache)}
        onRetry={loadAccountAndSettings}
      />
      <CalendarProvider>
        <Suspense fallback={<Spinner />}>
          <div suppressHydrationWarning className="flex md:hidden flex-1 min-w-0 bg-[#111315]">
            <MobileLayoutV2>{isMobile ? pageContent : null}</MobileLayoutV2>
          </div>
          <div suppressHydrationWarning className="hidden md:flex flex-1 min-w-0 bg-[#111315]">
            <DesktopLayoutV2>{isMobile ? null : pageContent}</DesktopLayoutV2>
          </div>
          {/* Composer windows: outside both layouts. In the desktop one they were inside a wrapper hidden on phones, so
              Compose on a phone opened a window nobody could see */}
          <ComposerWindows />
          <NewMailRecived />
          <MailboxListsSync />
          {/* Notices from the AirSend super admin: loaded, live over the socket, shown and hidden on time */}
          <SystemNoticesSync side="webmail" identity={email} />
          <NotificationRequest />
          <MeetingWaitingRoom enabled={canAccessWorkspace} />
          <PresenceSync enabled={canAccessWorkspace} />
          <SentMailToast />
          {/* "Confirm external link URLs": asks before a link in a mail opens in a new tab */}
          <LinkConfirmDialog />
          <V2PageTitle denied={Boolean(gatedFeature && profileReady && !allowedByFeature[gatedFeature])} />
          {/* Every upload of the app (Files, workspace): here, outside the pages, so navigating never stops one. */}
          <UploadCenter email={email} />
        </Suspense>
      </CalendarProvider>
    </SocketContextProvider>
    </PhoneProvider>
  );

  // Providers that must sit above both sidebar and page:

  return content;
}

export default MainLayout;
