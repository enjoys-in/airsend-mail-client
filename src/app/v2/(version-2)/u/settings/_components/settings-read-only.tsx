"use client"

import { createContext, useContext } from "react"

/**
 * True inside a settings tab an organization member may see but not change (their admin manages it). Tabs that keep
 * a part usable (ORG_SELF_GATED_SETTINGS_KEYS) read it to disable the rest themselves.
 */
export const SettingsReadOnlyContext = createContext(false)

export const useSettingsReadOnly = () => useContext(SettingsReadOnlyContext)
