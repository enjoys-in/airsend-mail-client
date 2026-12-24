"use client"

import React from 'react'
import { db } from '@/db'
import { useSettingsStore } from '@/store/settings'
import dot from 'dot-object';
import { API } from '@/lib/api/handler';
import { toast } from 'sonner';
import { isSyncingFromBackend, withSyncGuard } from '@/lib/api/sync-guard';

const IdbSyncHookApi = () => {
    // Selector only — destructuring the whole settings store re-rendered on every settings change
    const setSettings = useSettingsStore((s) => s.setSettings)
    React.useEffect(() => {
        const handler = async (changes: any) => {
            // Skip if we're syncing FROM backend TO IDB (prevents loop)
            if (isSyncingFromBackend()) {
                return;
            }

            for (const e of changes) {
                if (e.table.toLowerCase() === 'settings') {
                    const email = (e as any).key
                    const { updatedAt, ...modifications } = dot.object((e as any).mods) as any;

                    if (Object.keys(modifications).length === 0) {
                        toast.info("Nothing to Update")
                        continue // `return` here dropped the rest of the batch
                    }

                    // Extract only the changed settings fields (delta)
                    const delta = modifications.settings ?? modifications
                    const { usage, mailbox_size, quota_in_percent, ...settingsDelta } = delta

                    if (Object.keys(settingsDelta).length === 0) {
                        continue
                    }

                    // Guard: verify that at least one field in settingsDelta actually differs from oldObj
                    const oldSettings = (e as any)?.oldObj?.settings || {};
                    const hasRealChange = Object.keys(settingsDelta).some((k) => {
                        const oldVal = oldSettings[k];
                        const newVal = settingsDelta[k];
                        return JSON.stringify(oldVal) !== JSON.stringify(newVal);
                    });

                    if (!hasRealChange) {
                        continue;
                    }

                    /* The save failed: put the changed fields back in IndexedDB (without syncing that) and in Zustand */
                    const rollback = async () => {
                        const previous = Object.fromEntries(Object.keys(settingsDelta).map((k) => [k, oldSettings[k]]))
                        setSettings(previous)
                        const changes = Object.fromEntries(Object.entries(previous).map(([k, v]) => [`settings.${k}`, v]))
                        await withSyncGuard(() => db.settings.update(email, changes as any)).catch(() => undefined)
                    }

                    /* Backend-first: push only changed fields to API, rollback on failure */
                    toast.promise(
                        API.handleUpdateMailUserSetting({
                            email,
                            settings: settingsDelta,
                        }).then(({ data }: any) => {
                            if (!data.success) {
                                void rollback()
                                throw new Error(data.message || "Update rejected by server")
                            }
                        }, (error: unknown) => {
                            void rollback()
                            throw error
                        }),
                        {
                            loading: "Syncing settings…",
                            success: "Settings saved",
                            error: "Failed to save — reverted",
                        },
                    )
                }
            }
        };

        (db as any).on('changes', handler);

        return () => {
            db.on('changes').unsubscribe(handler);
        };
    }, []);

    return null
}

export default IdbSyncHookApi