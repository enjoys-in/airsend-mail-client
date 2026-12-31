"use client"

import { useCallback, useEffect, useState } from "react"
import { Check, Pencil, Plus, Trash2, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { API } from "@/lib/api/handler"
import { MailLablesType, type MailBoxListAPIResponse } from "@/lib/types/MailBoxListResponse.interface"
import { useMailStore } from "@/store/mails"
import { isAliasFolder, reservedMailboxMessage } from "@/lib/mail/mailbox-aliases"

type Kind = "FOLDER" | "LABEL"
const DEFAULT_COLOR = "#6366f1"

const errorMessage = (error: unknown, fallback: string) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback

/**
 * The user's folders or labels (folders CRUD of the API), kept in step with the sidebar lists. With `colors` off
 * ("Enable custom folder colors"), no color is picked or sent; a stored one is kept for when colors are back on.
 */
export function FolderLabelList({ kind, colors = true }: { kind: Kind; colors?: boolean }) {
  const noun = kind === "FOLDER" ? "folder" : "label"
  const setAllFolders = useMailStore((s) => s.setAllFolders)
  const setAllLabels = useMailStore((s) => s.setAllLabels)
  const [items, setItems] = useState<MailBoxListAPIResponse[] | null>(null)
  const [creating, setCreating] = useState(false)
  const [newTitle, setNewTitle] = useState("")
  const [newColor, setNewColor] = useState(DEFAULT_COLOR)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editTitle, setEditTitle] = useState("")
  const [busy, setBusy] = useState(false)

  const publish = useCallback((list: MailBoxListAPIResponse[]) => {
    setItems(list)
    if (kind === "FOLDER") setAllFolders(list as any)
    else setAllLabels(list as any)
  }, [kind, setAllFolders, setAllLabels])

  useEffect(() => {
    let cancelled = false
    API.fetchUserFolderLabels(kind === "FOLDER" ? MailLablesType.FOLDER : MailLablesType.LABEL)
      .then(({ data }) => {
        if (cancelled) return
        const list = data?.success && Array.isArray(data.result) ? data.result.filter((f) => !f.is_system && !isAliasFolder(f)) : []
        setItems(list)
      })
      .catch(() => !cancelled && setItems([]))
    return () => {
      cancelled = true
    }
  }, [kind])

  const run = async (job: () => Promise<void>, failure: string) => {
    if (busy) return
    setBusy(true)
    try {
      await job()
    } catch (error) {
      toast.error(errorMessage(error, failure))
    } finally {
      setBusy(false)
    }
  }

  const create = () => run(async () => {
    const title = newTitle.trim()
    if (!title) return
    // "Trash", "Junk", "Sent Items" … are system mailboxes (the API answers 400 reserved_mailbox_name)
    const reserved = reservedMailboxMessage(title)
    if (reserved) throw { response: { data: { message: reserved } } }
    const { data } = await API.createFolder({ title, type: kind, ...(colors ? { color: newColor } : {}) })
    if (!data?.success) throw { response: { data } }
    publish([...(items ?? []), data.result])
    setNewTitle("")
    setCreating(false)
  }, `Could not create the ${noun}`)

  const update = (item: MailBoxListAPIResponse, changes: { title?: string; color?: string }) => run(async () => {
    const reserved = changes.title ? reservedMailboxMessage(changes.title) : null
    if (reserved) throw { response: { data: { message: reserved } } }
    const { data } = await API.updateFolder(item.id, changes)
    if (!data?.success) throw { response: { data } }
    publish((items ?? []).map((i) => (i.id === item.id ? { ...i, ...data.result } : i)))
    setEditingId(null)
  }, `Could not update the ${noun}`)

  const remove = (item: MailBoxListAPIResponse) => {
    const warning = kind === "FOLDER"
      ? `Delete the folder "${item.title}"? Its mails are moved to the trash.`
      : `Delete the label "${item.title}"? It is removed from its mails.`
    if (!window.confirm(warning)) return
    return run(async () => {
      const { data } = await API.deleteFolder(item.id)
      if (!data?.success) throw { response: { data } }
      publish((items ?? []).filter((i) => i.id !== item.id))
    }, `Could not delete the ${noun}`)
  }

  return (
    <div className="py-2 space-y-2">
      {items === null ? (
        <p className="text-xs text-muted-foreground px-1">Loading…</p>
      ) : items.length === 0 && !creating ? (
        <p className="text-xs sm:text-sm text-muted-foreground px-1">No {noun}s yet.</p>
      ) : (
        <ul className="space-y-1.5">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-2 p-2 rounded-xl border border-border/60 bg-background/50">
              {colors && (
                <input
                  type="color"
                  aria-label={`Color of ${item.title}`}
                  className="size-6 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                  value={typeof item.color === "string" && item.color ? item.color : DEFAULT_COLOR}
                  disabled={busy}
                  onChange={(e) => update(item, { color: e.target.value })}
                />
              )}
              {editingId === item.id ? (
                <>
                  <Input
                    autoFocus
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && editTitle.trim()) update(item, { title: editTitle.trim() })
                      if (e.key === "Escape") setEditingId(null)
                    }}
                    className="h-8 text-xs sm:text-sm"
                  />
                  <Button type="button" size="icon" variant="ghost" className="size-8" disabled={busy || !editTitle.trim()} onClick={() => update(item, { title: editTitle.trim() })} aria-label="Save name">
                    <Check className="size-4" />
                  </Button>
                  <Button type="button" size="icon" variant="ghost" className="size-8" onClick={() => setEditingId(null)} aria-label="Cancel">
                    <X className="size-4" />
                  </Button>
                </>
              ) : (
                <>
                  <span className="flex-1 min-w-0 truncate text-xs sm:text-sm">{item.title}</span>
                  <Button type="button" size="icon" variant="ghost" className="size-8 text-muted-foreground" disabled={busy} onClick={() => { setEditingId(item.id); setEditTitle(item.title) }} aria-label={`Rename ${item.title}`}>
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button type="button" size="icon" variant="ghost" className="size-8 text-muted-foreground hover:text-destructive" disabled={busy} onClick={() => remove(item)} aria-label={`Delete ${item.title}`}>
                    <Trash2 className="size-3.5" />
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {creating ? (
        <div className="flex items-center gap-2 pt-1">
          {colors && (
            <input type="color" aria-label={`New ${noun} color`} className="size-6 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0" value={newColor} onChange={(e) => setNewColor(e.target.value)} />
          )}
          <Input
            autoFocus
            placeholder={`New ${noun} name`}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") create()
              if (e.key === "Escape") setCreating(false)
            }}
            className="h-8 text-xs sm:text-sm"
          />
          <Button type="button" size="sm" className="h-8 rounded-lg" disabled={busy || !newTitle.trim()} onClick={create}>Add</Button>
          <Button type="button" size="icon" variant="ghost" className="size-8" onClick={() => setCreating(false)} aria-label="Cancel">
            <X className="size-4" />
          </Button>
        </div>
      ) : null}

      <NewButton onClick={() => setCreating(true)} label={`New ${kind === "FOLDER" ? "Folder" : "Label"}`} hidden={creating} />
    </div>
  )
}

function NewButton({ onClick, label, hidden }: { onClick: () => void; label: string; hidden: boolean }) {
  if (hidden) return null
  return (
    <Button type="button" size="sm" variant="outline" className="h-8 rounded-xl text-xs sm:text-sm gap-1.5" onClick={onClick}>
      <Plus className="size-3.5" />
      {label}
    </Button>
  )
}
