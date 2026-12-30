"use client"

import { useMemo } from "react"
import { useSettingsStore } from "@/store/settings"
import { readFolderColorOptions, type FolderColorOptions } from "@/lib/mail/folder-menu"

/** Settings, Folders and labels: whether the sidebar shows folder colors, and whether subfolders take their parent's. */
export function useFolderColorOptions(): FolderColorOptions {
    const stored = useSettingsStore((s) => s.settings?.folders_settings)
    return useMemo(() => readFolderColorOptions(stored), [stored])
}
