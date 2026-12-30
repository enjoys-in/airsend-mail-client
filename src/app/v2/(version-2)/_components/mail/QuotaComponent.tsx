"use client";

import React, { useEffect, useState } from 'react';
import SidebarStroageView from './SidebarStroageView';

import { ApiResponse } from '@/lib/types';
import { StorageUsageSkeleton } from './StorageUsageSkelton';
import { API } from '@/lib/api/handler';
import { AxiosResponse } from 'axios';
import { useMailStore } from '@/store/mails';
import { QuotaResponse } from '@/lib/types/QuotaResponse';
import { airsendDB } from '@/db';
import { useAppSelector } from '@/store/hooks';
import { useSockets } from '@/hooks/useSockets';
import { SocketEventConstants } from '@/lib/sockets/socket-constants';
import { CustomEventKey, useCustomEvent } from '@/hooks/use-custom-event';
import { normEmail } from '@/lib/mail/mailbox-rows';

/** Accounts whose quota the API confirmed on this page load (the sidebar remounts on navigation). */
const quotaChecked = new Set<string>();
/** Quota of each shared mailbox opened on this page load, by its address: shown at once when it is opened again. */
const sharedQuotas = new Map<string, QuotaResponse>();

/**
 * The storage bar of the sidebar: the account's own mailbox, or the shared mailbox open in the sidebar
 * while one is (each mailbox has its own usage and limit). The own quota is kept in the store and the
 * account's stored settings, and follows the socket's @@MAIL_USAGE (the socket is the account's own).
 * A shared mailbox's quota is asked of the API (the request names that mailbox) each time it is opened.
 */
const QuotaComponent = () => {
    const quota = useMailStore(state => state.quota);
    const setQuota = useMailStore(state => state.setQuota);
    const activeSharedMailbox = useMailStore(state => state.activeSharedMailbox);
    const sharedMailboxes = useMailStore(state => state.sharedMailboxes);
    const { socket } = useSockets()
    const currAccount = useAppSelector(state => state.accounts.currAccount)
    const { listen } = useCustomEvent(CustomEventKey.SyncMail);
    const { listen: listenQuota } = useCustomEvent<{ mailbox?: string }>(CustomEventKey.RefreshQuota);

    const own = normEmail(currAccount?.email);
    const shared = normEmail(activeSharedMailbox);
    const viewingShared = !!shared && shared !== own;
    const [sharedQuota, setSharedQuota] = useState<QuotaResponse | null>(() => (viewingShared ? sharedQuotas.get(shared) ?? null : null));

    const fetchQuotaFromAPI = React.useCallback(async () => {
        if (!currAccount?.email) return
        try {
            // Named: with a shared mailbox open, the interceptor would ask for that one
            const { data } = await API.getQuota(currAccount.email) as AxiosResponse<ApiResponse<QuotaResponse>>;
            if (!data.success) return

            await airsendDB.addNestedItem("settings", currAccount.email, {
                "settings.usage": data.result.usage,
                "settings.mailbox_size": data.result.limit,
                "settings.quota_in_percent": data.result.quota_in_percent
            })
            setQuota(data.result);
            quotaChecked.add(currAccount.email.toLowerCase());
        } catch (error) {
            // silently fail — cached data stays
        }
    }, [currAccount?.email, setQuota]);

    const fetchSharedQuota = React.useCallback(async (mailbox: string) => {
        try {
            const { data } = await API.getQuota(mailbox) as AxiosResponse<ApiResponse<QuotaResponse>>;
            if (!data.success || !data.result) return
            sharedQuotas.set(mailbox, data.result);
            // Only if that mailbox is still the one open
            if (normEmail(useMailStore.getState().activeSharedMailbox) === mailbox) setSharedQuota(data.result);
        } catch (error) {
            // silently fail — the last known quota stays
        }
    }, []);

    // A shared mailbox opened: its last known quota at once, then the API's
    useEffect(() => {
        if (!viewingShared) {
            setSharedQuota(null);
            return
        }
        setSharedQuota(sharedQuotas.get(shared) ?? null);
        void fetchSharedQuota(shared);
    }, [viewingShared, shared, fetchSharedQuota]);

    // Mail deleted for good in a mailbox (Empty in the trash): its quota again, if it is the own one or the one open
    useEffect(() => listenQuota((detail) => {
        const box = normEmail(detail?.mailbox);
        if (!box || box === own) {
            void fetchQuotaFromAPI();
            return;
        }
        if (box === normEmail(useMailStore.getState().activeSharedMailbox)) void fetchSharedQuota(box);
        else sharedQuotas.delete(box);
    }), [listenQuota, own, fetchQuotaFromAPI, fetchSharedQuota]);

    // On mount: show the stored quota at once, then ask the API once per page load (the usage
    // changes on other devices too; the totals in socket @@MAIL_USAGE keep it current afterwards)
    useEffect(() => {
        if (!currAccount?.email) return

        // Show cached data immediately (if available)
        airsendDB.getMultiNestedItem("settings", currAccount.email, [
            "settings.usage",
            "settings.mailbox_size",
        ]).then((item) => {
            if (item.success && item.value?.settings?.usage != null && item.value?.settings?.mailbox_size) {
                setQuota({
                    usage: Number(item.value.settings.usage),
                    limit: Number(item.value.settings.mailbox_size),
                    quota_in_percent: Number(
                        Number(item.value.settings.usage) / Number(item.value.settings.mailbox_size) * 100
                    ).toFixed(2),
                });
                if (!quotaChecked.has(currAccount.email.toLowerCase())) fetchQuotaFromAPI();
            } else {
                // No cached data in IDB — fetch from API
                fetchQuotaFromAPI();
            }
        }).catch(() => {
            // IDB not configured or errored — fetch from API
            fetchQuotaFromAPI();
        });
    }, [currAccount?.email, fetchQuotaFromAPI, setQuota]);


    useEffect(() => {
        const updateQuota = async (value: string) => {
            try {
                // The mailbox's new total in bytes (logs-worker), not the size of one mail: don't add it up
                const totalUsage = Number(JSON.parse(value))
                if (!Number.isFinite(totalUsage) || totalUsage < 0) return

                // Read fresh quota from Zustand (not stale closure)
                const currentQuota = useMailStore.getState().quota
                if (!currentQuota) return

                const limit = Number(currentQuota.limit)
                if (isNaN(limit) || limit === 0) return

                const quota_in_percent = (totalUsage / limit * 100).toFixed(2)

                await airsendDB.updateMultipleNestedItems("settings", currAccount?.email as string, {
                    "settings.usage": totalUsage,
                    "settings.quota_in_percent": quota_in_percent,
                });

                setQuota({
                    limit,
                    usage: totalUsage,
                    quota_in_percent,
                });
            } catch (error) {
                // Fallback: just refresh from API
                fetchQuotaFromAPI()
            }
        };

        socket.on(SocketEventConstants.MAIL_USAGED, updateQuota);
        // Sync: the own quota, and the shared mailbox's when one is open
        const unsubscribe = listen(() => {
            fetchQuotaFromAPI()
            const open = normEmail(useMailStore.getState().activeSharedMailbox)
            if (open && open !== normEmail(currAccount?.email)) void fetchSharedQuota(open)
        })
        return () => {
            socket.off(SocketEventConstants.MAIL_USAGED, updateQuota);
            unsubscribe()
        };

    }, [currAccount?.email, fetchQuotaFromAPI, fetchSharedQuota, listen, setQuota, socket]);

    if (viewingShared) {
        const box = sharedMailboxes?.find((m) => normEmail(m.owner_email) === shared);
        return sharedQuota !== null ? (
            <SidebarStroageView total={Number(sharedQuota.limit)} used={Number(sharedQuota.usage)} mailbox={box?.name || shared} />
        ) : <StorageUsageSkeleton />;
    }

    return quota !== null ? (
        <SidebarStroageView total={Number(quota?.limit)} used={Number(quota?.usage)} />
    ) : <StorageUsageSkeleton />;
};

export default QuotaComponent;
