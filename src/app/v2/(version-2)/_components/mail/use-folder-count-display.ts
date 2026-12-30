"use client"
/**
 * The count each sidebar row shows ("Change folder count" in its menu), saved per folder path in the
 * account's settings (folders_settings.count_display). Read from the stored settings row with a live
 * query, so every row and tab follows a change at once; the settings sync pushes it to the API.
 */
import { useCallback } from "react"
import { useLiveQuery } from "dexie-react-hooks"
import { airsendDB, db } from "@/db"
import { useSettingsStore } from "@/store/settings"
import { readCountDisplay, type CountDisplay } from "@/lib/mail/folder-menu"
import type { IFoldersSettings } from "@/lib/types/get-user-settings-response"

export function useFolderCountDisplay(account: string | null | undefined) {
  const email = account ?? ""
  const saved = useLiveQuery(
    async () => (email ? ((await db.settings.get(email)) as { settings?: { folders_settings?: IFoldersSettings } } | undefined)?.settings?.folders_settings : undefined),
    [email],
  )

  const modeOf = useCallback(
    (path: string | null | undefined): CountDisplay => readCountDisplay(saved?.count_display?.[(path ?? "").toLowerCase()]),
    [saved],
  )

  const setMode = useCallback(
    async (path: string, mode: CountDisplay) => {
      if (!email || !path) return
      const row = (await db.settings.get(email)) as { settings?: { folders_settings?: IFoldersSettings } } | undefined
      const current = row?.settings?.folders_settings ?? ({} as IFoldersSettings)
      const map = { ...(current.count_display ?? {}) }
      // "auto" is the default: not stored
      if (mode === "auto") delete map[path.toLowerCase()]
      else map[path.toLowerCase()] = mode
      const next: IFoldersSettings = { ...current, count_display: map }
      await airsendDB.updateNestedItem("settings", email, "settings.folders_settings" as any, next as any)
      useSettingsStore.getState().setSettings({ folders_settings: next })
    },
    [email],
  )

  return { modeOf, setMode }
}
