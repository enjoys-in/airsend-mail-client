"use client"
/**
 * How inbox categories show (folders_settings.inbox_categories: chips, tabs or off), from the signed-in account's
 * stored settings. One Dexie live query per account, shared by every caller (each mail row reads it), so a change
 * in Settings shows everywhere at once without one query per row.
 */
import { useCallback, useSyncExternalStore } from "react"
import { liveQuery, type Subscription } from "dexie"
import { db } from "@/db"
import { useAppSelector } from "@/store/hooks"
import { readCategoryMode, type CategoryMode } from "@/lib/mail/mail-categories"

type Entry = { mode: CategoryMode; listeners: Set<() => void>; subscription: Subscription | null }
const entries = new Map<string, Entry>()

function entryFor(email: string): Entry {
  let entry = entries.get(email)
  if (!entry) {
    entry = { mode: "chips", listeners: new Set(), subscription: null }
    entries.set(email, entry)
  }
  return entry
}

function subscribe(email: string, listener: () => void) {
  const entry = entryFor(email)
  entry.listeners.add(listener)
  if (!entry.subscription && email) {
    entry.subscription = liveQuery(() => db.settings.get(email)).subscribe({
      next: (row) => {
        const value = (row as { settings?: { folders_settings?: { inbox_categories?: unknown } } } | undefined)
          ?.settings?.folders_settings?.inbox_categories
        const mode = readCategoryMode(value)
        if (mode === entry!.mode) return
        entry!.mode = mode
        entry!.listeners.forEach((l) => l())
      },
      error: () => { },
    })
  }
  return () => {
    entry.listeners.delete(listener)
    if (entry.listeners.size === 0) {
      entry.subscription?.unsubscribe()
      entry.subscription = null
    }
  }
}

export function useInboxCategoryMode(): CategoryMode {
  // The settings row's key, as the rest of the app reads it (the account address as stored)
  const email = useAppSelector((s) => s.accounts.currAccount?.email) ?? ""
  // Stable per account, or React would unsubscribe and subscribe again on every render
  const subscribeToMode = useCallback((listener: () => void) => subscribe(email, listener), [email])
  const getMode = useCallback(() => entryFor(email).mode, [email])
  return useSyncExternalStore(subscribeToMode, getMode, () => "chips" as CategoryMode)
}
