"use client";
import { socketAddListeners, socketRemoveListeners } from "@/lib/sockets/listeners";
import { appSocket } from "@/lib/sockets/socket";
import { SocketEventConstants } from "@/lib/sockets/socket-constants";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchCurrentUser } from "@/store/slices/account";
import { syncUserSettings } from "@/lib/api/sync-user-settings";
import { API } from "@/lib/api/handler";
import { useMailStore } from "@/store/mails";
import { setActiveMailbox } from "@/lib/api/mailbox-context";
import { broadcastLogout } from "@/lib/auth-sync";
import { toast } from "sonner";
import React, { PropsWithChildren, useRef } from "react";
import { Socket } from "socket.io-client";

export const SocketContext = React.createContext<{ socket: Socket; isConnected: boolean }>({
    socket: appSocket,
    isConnected: false,
});

const SocketContextProvider = ({ children }: PropsWithChildren) => {
    const dispatch = useAppDispatch();
    const currAcc = useAppSelector((state) => state.accounts.currAccount);
    const [isConnected, setIsConnected] = React.useState(appSocket.connected);
    // Track the email we last connected with to avoid redundant cycles
    const registeredEmailRef = useRef<string | null>(null);
    // Track whether listeners are already attached (survives remounts)
    const listenersAttachedRef = useRef(false);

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
            console.log("✅ Socket connected");
            setIsConnected(true);
            registeredEmailRef.current = currAcc.email;
            appSocket.emit(SocketEventConstants.REGISTER_CLIENT, currAcc.email);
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
                broadcastLogout("user");
                appSocket.disconnect();
                window.location.href = "/v2";
            };

            const handleAuthzUpdated = () => {
                dispatch(fetchCurrentUser());
                syncUserSettings();
            };

            const handleSharedMailboxUpdated = async () => {
                try {
                    const { data } = await API.getSharedMailboxes();
                    if (!data?.success) return;
                    const list = Array.isArray(data.result) ? data.result : [];
                    const store = useMailStore.getState();
                    store.setSharedMailboxes(list);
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

            appSocket.on("connect", handleConnect);
            appSocket.on("disconnect", handleDisconnect);
            appSocket.on("connect_error", handleConnectError);
            appSocket.on(SocketEventConstants.ACCOUNT_REVOKED, handleAccountRevoked);
            appSocket.on(SocketEventConstants.BANNED, handleAccountRevoked);
            appSocket.on(SocketEventConstants.AUTHZ_UPDATED, handleAuthzUpdated);
            appSocket.on(SocketEventConstants.SHARED_MAILBOX_UPDATED, handleSharedMailboxUpdated);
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

    // Disconnect on true unmount (leaving the app)
    React.useEffect(() => {
        return () => {
            if (listenersAttachedRef.current) {
                appSocket.off("connect");
                appSocket.off("disconnect");
                appSocket.off("connect_error");
                appSocket.off(SocketEventConstants.ACCOUNT_REVOKED);
                appSocket.off(SocketEventConstants.BANNED);
                appSocket.off(SocketEventConstants.AUTHZ_UPDATED);
                appSocket.off(SocketEventConstants.SHARED_MAILBOX_UPDATED);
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
