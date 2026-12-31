"use client"
/**
 * The right-click menu of a sidebar folder row (also a long press on touch): create a sub-folder,
 * rename, color, which count the row shows, delete, empty, mark all as read, open in a new window.
 * Items a row cannot use are shown disabled (system mailboxes keep their name and cannot be deleted).
 * The account's own folders, or (with `mailbox`) the folders of a mailbox shared with it, where the
 * share's role and scope (`access`) decide which items work, as the API checks them.
 */
import { useState, type ReactNode } from "react"
import { usePathname } from "next/navigation"
import { toast } from "sonner"
import {
  CheckCheck,
  ExternalLink,
  FolderPlus,
  Hash,
  Palette,
  Pencil,
  Trash2,
  Eraser,
} from "lucide-react"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { useAppSelector } from "@/store/hooks"
import { useMailStore } from "@/store/mails"
import { CustomEventKey, useCustomEvent } from "@/hooks/use-custom-event"
import { countDisplayKey, folderMenuState, folderSummary, folderTint, type CountDisplay, type FolderAccess, type FolderRowKind } from "@/lib/mail/folder-menu"
import {
  createSubfolder,
  deleteFolder,
  emptyFolder,
  folderErrorMessage,
  markFolderRead,
  recolorFolder,
  renameFolder,
} from "@/lib/mail/folder-actions"
import { useFolderCountDisplay } from "./use-folder-count-display"
import { useFolderColorOptions } from "./use-folder-colors"

/** The colors offered in "Change color". */
export const FOLDER_COLORS = [
  "#ef4444", "#f97316", "#f59e0b", "#eab308", "#22c55e", "#14b8a6",
  "#06b6d4", "#3b82f6", "#6366f1", "#8b5cf6", "#ec4899", "#64748b",
] as const

/** "No color": the database column's default, drawn as the row's usual color (folderTint). */
const NO_COLOR = "#000000"

const COUNT_LABELS: Record<CountDisplay, string> = {
  auto: "Unread, else total",
  unread: "Unread only",
  total: "Total",
  none: "Don't show",
}

export interface FolderMenuRow {
  id?: number | null
  path: string
  title: string
  /** The name shown in the sidebar (system mailboxes: "Inbox", "Trash"...). */
  label?: string
  color?: string | null
  is_system?: boolean
  total_count?: number | null
  unread_count?: number | null
}

type Pending = "subfolder" | "rename" | "delete" | "empty" | null

export function FolderContextMenu({
  kind,
  folder,
  hasChildren = false,
  mailbox,
  access,
  children,
}: {
  kind: FolderRowKind
  folder: FolderMenuRow
  hasChildren?: boolean
  /** A mailbox shared with the account (its owner's address); left out: the account's own. */
  mailbox?: string | null
  /** What the share allows in `mailbox`; left out: everything (own mailbox). */
  access?: FolderAccess
  children: ReactNode
}) {
  const account = useAppSelector((s) => s.accounts.currAccount?.email) ?? ""
  const activeSharedMailbox = useMailStore((s) => s.activeSharedMailbox)
  const pathname = usePathname()
  const { emit: reloadOpenFolder } = useCustomEvent(CustomEventKey.SyncMail)
  const { emit: refreshQuota } = useCustomEvent<{ mailbox: string }>(CustomEventKey.RefreshQuota)
  const { modeOf, setMode } = useFolderCountDisplay(account)
  const colorOptions = useFolderColorOptions()
  const [pending, setPending] = useState<Pending>(null)
  const [name, setName] = useState("")
  const [busy, setBusy] = useState(false)

  const path = folder.path.toLowerCase()
  const sharedBox = (mailbox ?? "").trim().toLowerCase()
  const target = { viewer: account, mailbox: sharedBox || account }
  const countKey = countDisplayKey(path, sharedBox)
  const shownName = folder.label ?? folder.title
  const id = typeof folder.id === "number" ? folder.id : Number(folder.id)
  const saved = Number.isInteger(id) && id > 0
  const state = folderMenuState(kind, {
    isSystem: folder.is_system,
    hasChildren,
    total: Number(folder.total_count) || 0,
    unread: Number(folder.unread_count) || 0,
    access,
  })
  const onScreen = () =>
    (activeSharedMailbox ?? "").toLowerCase() === sharedBox && (pathname ?? "").toLowerCase().split("/")[4] === path

  // A dialog opened from a menu item: after the menu has closed, or Radix leaves the page without pointer events
  const open = (next: Exclude<Pending, null>) => {
    setName(next === "rename" ? folder.title : "")
    setTimeout(() => setPending(next), 0)
  }

  const run = async (job: () => Promise<string | void>, failure: string) => {
    if (busy || !account) return
    setBusy(true)
    try {
      const message = await job()
      if (message) toast.success(message)
      setPending(null)
    } catch (error) {
      toast.error(folderErrorMessage(error, failure))
    } finally {
      setBusy(false)
    }
  }

  const submitName = () => {
    const title = name.trim()
    if (!title || !saved) return
    if (pending === "subfolder") {
      return run(async () => {
        await createSubfolder(target, id, title, folder.color)
        return `Folder "${title}" created`
      }, "Could not create the folder")
    }
    if (title === folder.title) return setPending(null)
    return run(async () => {
      await renameFolder(target, id, title)
      return `Renamed to "${title}"`
    }, `Could not rename the ${kind === "label" ? "label" : "folder"}`)
  }

  const confirmDelete = () => run(async () => {
    const trashed = await deleteFolder(target, id)
    if (kind === "label") return `Label "${shownName}" deleted`
    return trashed > 0 ? `Folder deleted, ${trashed} mail${trashed === 1 ? "" : "s"} moved to Trash` : "Folder deleted"
  }, `Could not delete the ${kind === "label" ? "label" : "folder"}`)

  const confirmEmpty = () => run(async () => {
    const count = await emptyFolder(target, path)
    if (onScreen()) reloadOpenFolder()
    // Emptied for good: the storage it held is free now. The own bar also hears it from the socket; a shared
    // mailbox's usage reaches only its owner's socket, so the bar asks again
    if (path === "deleted") refreshQuota({ mailbox: target.mailbox })
    if (path === "deleted") return `Trash emptied: ${count} mail${count === 1 ? "" : "s"} deleted`
    return `${count} mail${count === 1 ? "" : "s"} moved to Trash`
  }, "Could not empty the folder")

  const markAllRead = () => run(async () => {
    const count = await markFolderRead(target, path)
    if (onScreen()) reloadOpenFolder()
    return count > 0 ? `${count} mail${count === 1 ? "" : "s"} marked read` : undefined
  }, "Could not mark the folder read")

  const recolor = (color: string) => {
    if (!saved) return
    void run(() => recolorFolder(target, id, color), "Could not change the color")
  }

  const openInNewWindow = () => {
    // The new tab opens in this folder's mailbox (lib/api/mailbox-context reads ?mailbox=): "me" for the own one
    const box = encodeURIComponent(sharedBox || "me")
    window.open(`/v2/u/mail/${encodeURIComponent(path)}?mailbox=${box}`, "_blank", "noopener,noreferrer")
  }

  const isTrash = path === "deleted"
  const noun = kind === "label" ? "label" : "folder"

  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
        <ContextMenuContent className="w-60">
          <ContextMenuLabel className="text-xs font-normal text-muted-foreground">
            {folderSummary(folder)}
          </ContextMenuLabel>
          <ContextMenuSeparator />

          {kind !== "label" && (
            <ContextMenuItem disabled={!state.createSubfolder || !saved} onSelect={() => open("subfolder")}>
              <FolderPlus className="mr-2 size-4" /> Create new subfolder
            </ContextMenuItem>
          )}
          <ContextMenuItem disabled={!state.rename || !saved} onSelect={() => open("rename")}>
            <Pencil className="mr-2 size-4" /> Rename
          </ContextMenuItem>
          {/* Settings, "Enable custom folder colors" off: the sidebar draws no colors, so none is offered */}
          {colorOptions.use && (
          <ContextMenuSub>
            <ContextMenuSubTrigger disabled={!state.color || !saved}>
              <Palette className="mr-2 size-4" /> Change color
            </ContextMenuSubTrigger>
            <ContextMenuSubContent className="p-2">
              <div className="grid grid-cols-6 gap-1.5">
                {FOLDER_COLORS.map((c) => (
                  <ContextMenuItem
                    key={c}
                    aria-label={`Color ${c}`}
                    onSelect={() => recolor(c)}
                    className="p-0 size-6 justify-center rounded-full focus:ring-2 focus:ring-ring"
                  >
                    <span
                      className={cn("size-5 rounded-full", folder.color?.toLowerCase() === c && "ring-2 ring-offset-1 ring-foreground")}
                      style={{ backgroundColor: c }}
                    />
                  </ContextMenuItem>
                ))}
              </div>
              {/* Back to the usual look: the column default, which folderTint reads as no color */}
              <ContextMenuSeparator className="my-2" />
              <ContextMenuItem disabled={!folderTint(folder.color)} onSelect={() => recolor(NO_COLOR)} className="text-xs">
                No color
              </ContextMenuItem>
            </ContextMenuSubContent>
          </ContextMenuSub>
          )}
          <ContextMenuSub>
            <ContextMenuSubTrigger disabled={!state.count}>
              <Hash className="mr-2 size-4" /> Change folder count
            </ContextMenuSubTrigger>
            <ContextMenuSubContent className="w-48">
              <ContextMenuRadioGroup
                value={modeOf(countKey)}
                onValueChange={(v) => void setMode(countKey, v as CountDisplay)}
              >
                {(Object.keys(COUNT_LABELS) as CountDisplay[]).map((mode) => (
                  <ContextMenuRadioItem key={mode} value={mode}>
                    {COUNT_LABELS[mode]}
                  </ContextMenuRadioItem>
                ))}
              </ContextMenuRadioGroup>
            </ContextMenuSubContent>
          </ContextMenuSub>
          <ContextMenuSeparator />

          <ContextMenuItem disabled={!state.remove || !saved} onSelect={() => open("delete")}>
            <Trash2 className="mr-2 size-4" /> Delete
          </ContextMenuItem>
          {kind !== "label" && (
            <ContextMenuItem disabled={!state.empty} onSelect={() => open("empty")}>
              <Eraser className="mr-2 size-4" /> Empty
            </ContextMenuItem>
          )}
          {kind !== "label" && (
            <>
              <ContextMenuSeparator />
              <ContextMenuItem disabled={!state.markAllRead || busy} onSelect={() => void markAllRead()}>
                <CheckCheck className="mr-2 size-4" /> Mark all as read
              </ContextMenuItem>
            </>
          )}
          <ContextMenuSeparator />
          <ContextMenuItem onSelect={openInNewWindow}>
            <ExternalLink className="mr-2 size-4" /> Open in new window
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>

      {/* Create sub-folder / rename */}
      <Dialog open={pending === "subfolder" || pending === "rename"} onOpenChange={(o) => !o && !busy && setPending(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {pending === "subfolder" ? `New folder in "${shownName}"` : `Rename ${noun}`}
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void submitName()
            }}
            className="space-y-4"
          >
            <Input
              autoFocus
              value={name}
              maxLength={64}
              placeholder="Folder name"
              onChange={(e) => setName(e.target.value)}
            />
            <DialogFooter>
              <Button type="button" variant="ghost" disabled={busy} onClick={() => setPending(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy || !name.trim()}>
                {pending === "subfolder" ? "Create" : "Rename"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete / empty */}
      <AlertDialog open={pending === "delete" || pending === "empty"} onOpenChange={(o) => !o && !busy && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pending === "delete" ? `Delete "${shownName}"?` : `Empty "${shownName}"?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pending === "delete"
                ? kind === "label"
                  ? "The label is removed from its mails. The mails stay where they are."
                  : "Its mails are moved to Trash, where they can be restored."
                : isTrash
                  ? `All ${Number(folder.total_count) || 0} mails in Trash are deleted for good. This cannot be undone.`
                  : `All ${Number(folder.total_count) || 0} mails in this folder are moved to Trash.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                // Stays open until the API answers
                e.preventDefault()
                void (pending === "delete" ? confirmDelete() : confirmEmpty())
              }}
            >
              {pending === "delete" ? "Delete" : isTrash ? "Delete all" : "Empty"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
