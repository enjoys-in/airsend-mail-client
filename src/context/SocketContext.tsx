"use client";
import { socketAddListeners, socketRemoveListeners } from "@/lib/sockets/listeners";
import { appSocket } from "@/lib/sockets/socket";
import { SocketEventConstants } from "@/lib/sockets/socket-constants";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchCurrentUser } from "@/store/slices/account";
import { syncUserSettings } from "@/lib/api/sync-user-settings";
import { useMailStore } from "@/store/mails";
import { setActiveMailbox } from "@/lib/api/mailbox-context";
import { broadcastLogout, wipeDeviceDataWithin } from "@/lib/auth-sync";
import { syncSharedMailboxes } from "@/db/shared-mailboxes";
import { onAccessTokenChange } from "@/lib/api/access-token";
import { eventBridge } from "@/lib/event-bridge";
import { forgetMailbox, forgetMails } from "@/lib/mail/load-raw-mail";
import { refreshFollowUps } from "@/lib/api/follow-ups";
import { refreshMerges } from "@/lib/api/mail-merges";
import { toast } from "sonner";
import React, { PropsWithChildren, useRef } from "react";
import { Socket } from "socket.io-client";
import { useRouter } from "next/navigation";

export const SocketContext = React.createContext<{ socket: Socket; isConnected: boolean }>({
    socket: appSocket,
    isConnected: false,
});

const SocketContextProvider = ({ children }: PropsWithChildren) => {
    const dispatch = useAppDispatch();
    // Read by handlers attached once (a toast's "Open")
    const router = useRouter();
    const routerRef = useRef(router);
    React.useEffect(() => {
        routerRef.current = router;
    }, [router]);
    const currAcc = useAppSelector((state) => state.accounts.currAccount);
    const [isConnected, setIsConnected] = React.useState(appSocket.connected);
    // Track the email we last connected with to avoid redundant cycles
    const registeredEmailRef = useRef<string | null>(null);
    // Track whether listeners are already attached (survives remounts)
    const listenersAttachedRef = useRef(false);
    // The handlers attached below, so unmount removes only these (not other providers' listeners)
    const handlersRef = useRef<Array<[string, (...args: any[]) => void]>>([]);
    // Current account, read by the connect handler (attached once) on every (re)connect
    const emailRef = useRef<string | null>(null);
    emailRef.current = currAcc?.email ?? null;
    // The user's own mailboxes (all signed-in accounts), read by handlers attached once
    const accounts = useAppSelector((state) => state.accounts.accounts);
    const ownMailboxesRef = useRef<string[]>([]);
    ownMailboxesRef.current = [currAcc?.email ?? "", ...(accounts ?? []).map((a) => a.email)].filter(Boolean);
    // Mailboxes the server refused to register (@@REGISTER_REJECTED): not retried this session
    const rejectedEmailsRef = useRef<Set<string>>(new Set());
    // The handshake was refused ("unauthorized"): socket.io does not retry a middleware
    // rejection, so the socket reconnects once the access token changes
    const unauthorizedRef = useRef(false);
    // A retry on a "confirmed" signal (unreadable httpOnly cookie) is made once, until the socket
    // connects again, so a cookie the socket can't use doesn't cause a handshake per API call
    const confirmedRetryUsedRef = useRef(false);

    React.useEffect(() => {
        if (!currAcc?.email) {
            // Only disconnect if we previously connected
            if (registeredEmailRef.current) {
                appSocket.disconnect();
                registeredEmailRef.current = null;
                setIsConnected(false);
            }
            return;
        }

        // If already connected with same email — nothing to do
        if (appSocket.connected && registeredEmailRef.current === currAcc.email) {
            return;
        }

        const handleConnect = () => {
            const email = emailRef.current;
            if (!email) return;
            console.log("✅ Socket connected");
            unauthorizedRef.current = false;
            confirmedRetryUsedRef.current = false;
            setIsConnected(true);
            registeredEmailRef.current = email;
            if (rejectedEmailsRef.current.has(email.toLowerCase())) return;
            appSocket.emit(SocketEventConstants.REGISTER_CLIENT, eventBridge.registrationFor(email));
        };

        const handleDisconnect = (reason: string) => {
            console.log("❌ Socket disconnected:", reason);
            setIsConnected(false);
            // Don't clear registeredEmailRef — socket.io will auto-reconnect
            // and we want handleConnect to re-register with the same email
        };

        const handleConnectError = (err: any) => {
            console.error("⚠️ Socket connection error:", err?.message || err);
            setIsConnected(false);
            if (err?.message === "unauthorized") unauthorizedRef.current = true;
        };

        // Only attach listeners once (they survive template remounts)
        if (!listenersAttachedRef.current) {
            const handleAccountRevoked = (payload?: { status?: string; reason?: string }) => {
                toast.error(payload?.reason || `Your account has been ${String(payload?.status || "suspended").toLowerCase()}`);
                localStorage.removeItem("admin_access_token");
                localStorage.removeItem("access_token");
                document.cookie = "admin_access_token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
                document.cookie = "access_token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
                document.cookie = "shield_user=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
                setActiveMailbox(null);
                // Account revoked or banned: a security event, so this device's data goes too
                broadcastLogout("user", { wipe: true });
                appSocket.disconnect();
                // Let the wipe finish (briefly) before leaving the page; the next page start completes it
                void wipeDeviceDataWithin().finally(() => {
                    window.location.href = "/v2";
                });
            };

            // The token can't access this mailbox: live updates are off for it, the app keeps working
            const handleRegisterRejected = (payload?: { email?: string; reason?: string }) => {
                const email = payload?.email?.toLowerCase();
                console.warn("⚠️ Socket registration rejected:", payload?.email, payload?.reason);
                if (!email || rejectedEmailsRef.current.has(email)) return;
                rejectedEmailsRef.current.add(email);
                toast.warning(`Live updates unavailable for ${payload?.email}`);
            };

            const handleAuthzUpdated = () => {
                dispatch(fetchCurrentUser());
                syncUserSettings();
            };

            const handleSharedMailboxUpdated = async () => {
                try {
                    const account = ownMailboxesRef.current[0];
                    if (!account) return;
                    // The server pushed a share change: the list is fetched into IndexedDB, where the
                    // sidebar, compose and send-as read it live
                    const list = await syncSharedMailboxes(account);
                    if (!list) return;
                    const store = useMailStore.getState();
                    // Mail of a shared mailbox no longer listed is dropped by the sync (db/shared-mailboxes.ts)
                    if (store.activeSharedMailbox) {
                        const stillActive = list.find(
                            (m: any) => m.owner_email.toLowerCase() === store.activeSharedMailbox!.toLowerCase(),
                        );
                        if (!stillActive) {
                            setActiveMailbox(null);
                            store.setActiveSharedMailbox(null, null);
                            toast.info("Access to the active shared mailbox was updated or removed.");
                            window.location.href = "/v2/u/mail/inbox";
                        } else if (stillActive.role !== store.activeSharedRole) {
                            store.setActiveSharedMailbox(stillActive.owner_email, stillActive.role);
                        }
                    }
                } catch { }
            };

            // Mails deleted for good (trash, drafts, a deleted mailbox): drop their cached bodies
            const handleMailPurged = (payload?: { email?: string; message_ids?: string[]; all?: boolean }) => {
                if (!payload?.email) return;
                if (payload.all) void forgetMailbox(payload.email);
                else if (Array.isArray(payload.message_ids)) void forgetMails(payload.email, payload.message_ids);
            };

            // Follow-ups changed (set, replied, sent, failed): the list and the sidebar count load again
            const handleFollowUpChanged = () => void refreshFollowUps();
            // A reminder came: nobody replied by the chosen time
            const handleFollowUpDue = (payload?: { id?: string; subject?: string; to?: string[] }) => {
                void refreshFollowUps();
                const to = Array.isArray(payload?.to) ? payload.to.join(", ") : "";
                toast.info(`No reply yet: ${to || payload?.subject || "a mail you sent"}`, {
                    description: to && payload?.subject ? payload.subject : undefined,
                    duration: 10_000,
                    action: { label: "Open", onClick: () => routerRef.current.push("/v2/u/follow-ups") },
                });
            };
            // A merge started, paused, finished or sent a batch: its list (and an open merge) load again, at most once
            // a second, and only where it shows (the next visit loads it anyway)
            let mergeTimer: ReturnType<typeof setTimeout> | null = null;
            const handleMergeChanged = () => {
                if (mergeTimer || !window.location.pathname.startsWith("/v2/u/mail-merge")) return;
                mergeTimer = setTimeout(() => {
                    mergeTimer = null;
                    void refreshMerges();
                }, 1000);
            };

            handlersRef.current = [
                ["connect", handleConnect],
                ["disconnect", handleDisconnect],
                ["connect_error", handleConnectError],
                [SocketEventConstants.ACCOUNT_REVOKED, handleAccountRevoked],
                [SocketEventConstants.BANNED, handleAccountRevoked],
                [SocketEventConstants.REGISTER_REJECTED, handleRegisterRejected],
                [SocketEventConstants.AUTHZ_UPDATED, handleAuthzUpdated],
                [SocketEventConstants.SHARED_MAILBOX_UPDATED, handleSharedMailboxUpdated],
                [SocketEventConstants.MAIL_PURGED, handleMailPurged],
                [SocketEventConstants.FOLLOW_UP_CHANGED, handleFollowUpChanged],
                [SocketEventConstants.FOLLOW_UP_REPLIED, handleFollowUpChanged],
                [SocketEventConstants.FOLLOW_UP_SENT, handleFollowUpChanged],
                [SocketEventConstants.FOLLOW_UP_FAILED, handleFollowUpChanged],
                [SocketEventConstants.FOLLOW_UP_DUE, handleFollowUpDue],
                [SocketEventConstants.MAIL_MERGE_CHANGED, handleMergeChanged],
                [SocketEventConstants.MAIL_MERGE_PROGRESS, handleMergeChanged],
            ];
            for (const [event, handler] of handlersRef.current) appSocket.on(event, handler);
            socketAddListeners(appSocket);
            listenersAttachedRef.current = true;
        }

        // Connect if not already connected
        if (!appSocket.connected) {
            appSocket.connect();
        } else {
            // Already connected (e.g. template remount) — just re-register if email changed
            if (registeredEmailRef.current !== currAcc.email) {
                handleConnect();
            }
        }

        // Cleanup only runs on true unmount (user navigates away from /v2 entirely)
        return () => {
            // Don't disconnect or remove listeners on template remounts.
            // The refs keep track — actual cleanup happens when email becomes null
            // or when the provider truly leaves the tree.
        };
    }, [currAcc?.email]);

    // A new token after an "unauthorized" handshake: connect once with it
    React.useEffect(() => {
        return onAccessTokenChange((signal) => {
            if (!unauthorizedRef.current || !emailRef.current || appSocket.connected) return;
            if (signal === "confirmed") {
                if (confirmedRetryUsedRef.current) return;
                confirmedRetryUsedRef.current = true;
            }
            unauthorizedRef.current = false;
            appSocket.connect();
        });
    }, []);

    // Disconnect on true unmount (leaving the app)
    React.useEffect(() => {
        return () => {
            if (listenersAttachedRef.current) {
                for (const [event, handler] of handlersRef.current) appSocket.off(event, handler);
                handlersRef.current = [];
                socketRemoveListeners(appSocket);
                listenersAttachedRef.current = false;
            }
            if (appSocket.connected) {
                appSocket.disconnect();
            }
            registeredEmailRef.current = null;
        };
    }, []);

    return (
        <SocketContext.Provider value={{ socket: appSocket, isConnected }}>
            {children}
        </SocketContext.Provider>
    );
};

export default SocketContextProvider;
