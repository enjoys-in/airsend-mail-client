"use client"

import { useEffect, useMemo, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { runMailAction, senderAddress } from "@/lib/mail/mail-actions"
import { useMailDialogStore, type MailDialog, type MailDialogScope } from "@/lib/mail/mail-dialogs"
import type { GetAllMailsPayload } from "@/lib/types/mail.interface"
import { blockedActionText, useBlockedAction } from "@/lib/mail/blocked-action"
import { useMailStore } from "@/store/mails"
import { canonicalMailboxPath } from "@/lib/mail/mailbox-aliases"
import { getDecryptedFields } from "../u/mail/[folder]/[message_id]/_components/use-mail-actions"
import { useMoveTargets } from "../u/mail/[folder]/_components/mail-menu-items"

/** The dialog a mail action asked for (lib/mail/mail-dialogs), mounted once for the mail pages. */
export function MailActionDialogs() {
  const dialog = useMailDialogStore((s) => s.dialog)
  const close = useMailDialogStore((s) => s.close)
  const router = useRouter()
  const params = useParams()
  // The mail left the folder: an opened one closes, back to the list (as the message menu does for its own actions)
  const moved = () => {
    const opened = params?.message_id as string | undefined
    const done = dialog
    close()
    // One message of a conversation: the conversation view takes it out and stays open (or goes back itself)
    if (done && "onMoved" in done && done.onMoved) {
      done.onMoved()
      return
    }
    if (done && "ids" in done && opened && done.ids.includes(opened)) {
      useMailStore.getState().setSelectedMail(null as never)
      router.push(`/v2/u/mail/${done.currentFolder}`)
    }
  }
  return (
    <Dialog open={!!dialog} onOpenChange={(open) => !open && close()}>
      {dialog?.kind === "move" && <MoveDialog dialog={dialog} onDone={moved} />}
      {dialog?.kind === "snooze" && <SnoozeDialog dialog={dialog} onDone={close} onMoved={moved} />}
      {dialog?.kind === "block" && <BlockDialog dialog={dialog} onDone={close} />}
      {dialog?.kind === "unspam" && <UnspamDialog dialog={dialog} onDone={close} onMoved={moved} />}
      {dialog?.kind === "add_to_tasks" && <AddToTasksDialog dialog={dialog} onDone={close} />}
    </Dialog>
  )
}

function MoveDialog({ dialog, onDone }: { dialog: Extract<MailDialog, { kind: "move" }>; onDone: () => void }) {
  const targets = useMoveTargets().filter(
    (t) => ![canonicalMailboxPath(dialog.currentFolder).toLowerCase(), "snoozed"].includes(canonicalMailboxPath(t.path).toLowerCase()),
  )
  const [busy, setBusy] = useState(false)

  const move = async (folderPath: string) => {
    setBusy(true)
    const outcome = await runMailAction(
      { action: dialog.action, message_id: dialog.ids, folder_path: folderPath, ...scopeOf(dialog) },
      dialog.currentFolder,
      { mails: dialog.mails },
    )
    setBusy(false)
    if (outcome === "done") onDone()
  }

  return (
    <DialogContent className="sm:max-w-sm">
      <DialogHeader>
        <DialogTitle>Move {dialog.ids.length === 1 ? "mail" : `${dialog.ids.length} mails`} to</DialogTitle>
        <DialogDescription>Pick a folder.</DialogDescription>
      </DialogHeader>
      <div className="-mx-1 max-h-72 overflow-y-auto">
        {targets.length === 0 && <p className="px-1 text-sm text-muted-foreground">There are no other folders.</p>}
        {targets.map((t) => (
          <button
            key={t.path}
            type="button"
            disabled={busy}
            onClick={() => void move(t.path)}
            className="w-full rounded-md px-2 py-1.5 text-left text-sm capitalize transition-colors hover:bg-accent disabled:opacity-50"
          >
            {t.title}
          </button>
        ))}
      </div>
    </DialogContent>
  )
}

/** "YYYY-MM-DDTHH:mm" in local time, the value format of a datetime-local input. */
function localInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function SnoozeDialog({ dialog, onDone, onMoved }: { dialog: Extract<MailDialog, { kind: "snooze" }>; onDone: () => void; onMoved: () => void }) {
  const [value, setValue] = useState(() => {
    const d = new Date(Date.now() + 24 * 3600 * 1000)
    d.setHours(8, 0, 0, 0)
    return localInputValue(d)
  })
  const [busy, setBusy] = useState(false)
  const until = new Date(value)
  const valid = !Number.isNaN(until.getTime()) && until.getTime() > Date.now()

  const snooze = async () => {
    if (!valid) return
    setBusy(true)
    const outcome = await runMailAction(
      { action: "snooze", message_id: dialog.ids, until: until.toISOString(), ...scopeOf(dialog) },
      dialog.currentFolder,
      { mails: dialog.mails },
    )
    setBusy(false)
    if (outcome === "done") onMoved()
  }

  return (
    <DialogContent className="sm:max-w-sm">
      <DialogHeader>
        <DialogTitle>Snooze until</DialogTitle>
        <DialogDescription>The mail leaves the inbox and comes back at this time.</DialogDescription>
      </DialogHeader>
      <Input type="datetime-local" value={value} min={localInputValue(new Date())} onChange={(e) => setValue(e.target.value)} />
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button disabled={!valid || busy} onClick={() => void snooze()}>
          Snooze
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

/** A dialog's action with its scope: one message of a conversation only, when it was opened for one. */
function scopeOf(dialog: MailDialogScope): { whole_thread?: false } {
  return dialog.wholeThread === false ? { whole_thread: false } : {}
}

/** The sender addresses of these mails (the rows the dialog was given, the list on screen or the opened mail), and their domains. */
function useSenders(ids: string[], given?: GetAllMailsPayload[]): { addresses: string[]; domains: string[] } {
  const mails = useMailStore((s) => s.all_emails)
  const selected = useMailStore((s) => s.selectedMail)
  return useMemo(() => {
    const wanted = new Set(ids)
    const rows = [...(given ?? []), ...(mails ?? []), ...(selected ? [selected] : [])].filter((m) => wanted.has(m.message_id))
    const addresses = [...new Set(rows.map((m) => senderAddress(getDecryptedFields(m).fromEmail)).filter(Boolean))]
    const domains = [...new Set(addresses.map((a) => a.split("@")[1]).filter(Boolean))]
    return { addresses, domains }
  }, [ids, given, mails, selected])
}

/** "Not spam": moves the mail to the inbox, and can always allow its senders or their whole domains. */
function UnspamDialog({ dialog, onDone, onMoved }: { dialog: Extract<MailDialog, { kind: "unspam" }>; onDone: () => void; onMoved: () => void }) {
  const [busy, setBusy] = useState(false)
  const { addresses, domains } = useSenders(dialog.ids, dialog.mails)
  const many = dialog.ids.length > 1

  const unspam = async (allow?: "sender" | "domain") => {
    setBusy(true)
    const outcome = await runMailAction(
      { action: "unspam", message_id: dialog.ids, confirmed: true, ...(allow && { allow }), ...scopeOf(dialog) },
      dialog.currentFolder,
      { mails: dialog.mails },
    )
    setBusy(false)
    if (outcome === "done") onMoved()
  }

  const option = "h-auto w-full justify-start whitespace-normal py-2 text-left"
  return (
    <DialogContent className="sm:max-w-sm">
      <DialogHeader>
        <DialogTitle>Not spam</DialogTitle>
        <DialogDescription>
          {many ? "These mails move" : "This mail moves"} to your inbox. Authenticated mail from an allowed sender always
          goes to your inbox.
        </DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-2">
        {addresses.length > 0 && (
          <Button variant="outline" className={option} disabled={busy} onClick={() => void unspam("sender")}>
            Always allow {addresses.length > 1 ? "these senders" : "this sender"} ({addresses.join(", ")})
          </Button>
        )}
        {domains.length > 0 && (
          <Button variant="outline" className={option} disabled={busy} onClick={() => void unspam("domain")}>
            Always allow everyone from {domains.join(", ")}
          </Button>
        )}
        <Button variant="outline" className={option} disabled={busy} onClick={() => void unspam()}>
          {many ? "Just these messages" : "Just this message"}
        </Button>
      </div>
      <DialogFooter>
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

/** Block the senders of these mails, or everyone from their domains (their mail then goes to spam or bounces, per settings). */
function BlockDialog({ dialog, onDone }: { dialog: Extract<MailDialog, { kind: "block" }>; onDone: () => void }) {
  const [busy, setBusy] = useState(false)
  const { addresses, domains } = useSenders(dialog.ids, dialog.mails)
  const blockedAction = useBlockedAction()

  const block = async (action: "block" | "block_domain") => {
    setBusy(true)
    const outcome = await runMailAction({ action, message_id: dialog.ids, confirmed: true, ...scopeOf(dialog) }, dialog.currentFolder, { mails: dialog.mails })
    setBusy(false)
    if (outcome === "done") onDone()
  }

  const option = "h-auto w-full justify-start whitespace-normal py-2 text-left text-destructive hover:text-destructive"
  return (
    <DialogContent className="sm:max-w-sm">
      <DialogHeader>
        <DialogTitle>Block {addresses.length > 1 ? "senders" : "sender"}</DialogTitle>
        <DialogDescription>
          {blockedActionText(blockedAction)} You can change this, or unblock, in Settings → Email Config.
        </DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-2">
        {addresses.length > 0 && (
          <Button variant="outline" className={option} disabled={busy} onClick={() => void block("block")}>
            Block {addresses.join(", ")}
          </Button>
        )}
        {domains.length > 0 && (
          <Button variant="outline" className={option} disabled={busy} onClick={() => void block("block_domain")}>
            Block everyone from {domains.join(", ")}
          </Button>
        )}
        {addresses.length === 0 && <p className="text-sm text-muted-foreground">No sender address found on this mail.</p>}
      </div>
      <DialogFooter>
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

interface Option {
  id: string
  name: string
}

function errorText(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback
}

/** Creates a task from a mail, in a project the user picks (the tasks API accepts the AirSend session). */
function AddToTasksDialog({ dialog, onDone }: { dialog: Extract<MailDialog, { kind: "add_to_tasks" }>; onDone: () => void }) {
  const [initial] = useState(() => {
    const fields = getDecryptedFields(dialog.mail)
    const mailUrl = `${window.location.origin}/v2/u/mail/${encodeURIComponent(dialog.folder)}/${encodeURIComponent(dialog.mail.message_id)}`
    return { title: fields.subject || "(no subject)", description: `From: ${fields.fromEmail}\n\n${mailUrl}` }
  })
  const [title, setTitle] = useState(initial.title)
  const [description, setDescription] = useState(initial.description)
  const [workspaces, setWorkspaces] = useState<Option[] | null>(null)
  const [workspaceId, setWorkspaceId] = useState("")
  const [projects, setProjects] = useState<Option[] | null>(null)
  const [projectId, setProjectId] = useState("")
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let alive = true
    import("@tasks/_fetchers/workspace/get-workspaces")
      .then(({ default: getWorkspaces }) => getWorkspaces())
      .then((list) => {
        if (!alive) return
        const options = list.map((w) => ({ id: w.id, name: w.name }))
        setWorkspaces(options)
        if (options.length === 1) setWorkspaceId(options[0].id)
      })
      .catch((err: unknown) => {
        if (alive) setError(errorText(err, "Could not load your workspaces"))
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!workspaceId) return
    let alive = true
    import("@tasks/_fetchers/project/get-projects")
      .then(({ default: getProjects }) => getProjects({ workspaceId }))
      .then((list) => {
        if (!alive) return
        const options = ((list ?? []) as Option[]).map((p) => ({ id: p.id, name: p.name }))
        setProjects(options)
        if (options.length === 1) setProjectId(options[0].id)
      })
      .catch((err: unknown) => {
        if (alive) setError(errorText(err, "Could not load the projects"))
      })
    return () => {
      alive = false
    }
  }, [workspaceId])

  const pickWorkspace = (id: string) => {
    setWorkspaceId(id)
    setProjects(null)
    setProjectId("")
  }

  const create = async () => {
    if (!projectId || !title.trim()) return
    setSaving(true)
    try {
      const [{ default: createTask }, { default: getColumns }, { getInitialTaskColumn }] = await Promise.all([
        import("@tasks/_fetchers/task/create-task"),
        import("@tasks/_fetchers/column/get-columns"),
        import("@tasks/_components/shared/modals/initial-task-column"),
      ])
      // The project's first open column, as the tasks app's own "new task" picks it
      const columns = await getColumns(projectId).catch(() => undefined)
      const status = getInitialTaskColumn(columns as Parameters<typeof getInitialTaskColumn>[0])?.slug ?? "to-do"
      await createTask(title.trim(), description, projectId, undefined, status, undefined, undefined, "no-priority")
      toast.success("Task created")
      onDone()
    } catch (err) {
      toast.error(errorText(err, "Could not create the task"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Add to Tasks</DialogTitle>
        <DialogDescription>Create a task from this mail.</DialogDescription>
      </DialogHeader>

      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="mail-task-title">Title</Label>
            <Input id="mail-task-title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mail-task-description">Description</Label>
            <Textarea id="mail-task-description" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label>Workspace</Label>
              <Select value={workspaceId} onValueChange={pickWorkspace} disabled={!workspaces}>
                <SelectTrigger>
                  <SelectValue placeholder={workspaces ? "Pick one" : "Loading…"} />
                </SelectTrigger>
                <SelectContent>
                  {workspaces?.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Project</Label>
              <Select value={projectId} onValueChange={setProjectId} disabled={!projects || projects.length === 0}>
                <SelectTrigger>
                  <SelectValue placeholder={!workspaceId ? "—" : projects ? (projects.length ? "Pick one" : "No projects") : "Loading…"} />
                </SelectTrigger>
                <SelectContent>
                  {projects?.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      )}

      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button disabled={!!error || !projectId || !title.trim() || saving} onClick={() => void create()}>
          {saving ? "Creating…" : "Create task"}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}
