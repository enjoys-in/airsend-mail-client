"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { API } from "@/lib/api/handler"
import type { ImapRemoteFolder, ImportJob } from "@/lib/types/mail-import"
import { useCachedQuery } from "@/hooks/use-cached-query"
import { cacheKey, type Fetcher } from "@/lib/cache"
import { useAppSelector } from "@/store/hooks"

const POLL_MS = 3000
const isActive = (job: ImportJob) => job.status === "queued" || job.status === "running"
const apiMessage = (error: unknown, fallback: string) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback

const STATUS_LABEL: Record<ImportJob["status"], string> = {
  queued: "Queued",
  running: "Importing",
  completed: "Done",
  failed: "Failed",
  cancelled: "Cancelled",
}

const fetchJobs: Fetcher<ImportJob[]> = async () => {
  const { data } = await API.listImports()
  if (!data?.success || !Array.isArray(data.result)) throw new Error(data?.message || "Could not load the imports")
  return data.result
}

/** Import mail from another IMAP server into this mailbox, with per-folder progress. */
export function ImapImport() {
  const [host, setHost] = useState("")
  const [port, setPort] = useState("993")
  const [tls, setTls] = useState(true)
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [folders, setFolders] = useState<ImapRemoteFolder[] | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState<"folders" | "start" | null>(null)
  // Past and running imports show at once from the shared cache; the list is refreshed when the page opens and the
  // running ones keep polling the API (each answer is written back).
  const scope = useAppSelector((s) => s.accounts?.currAccount?.email)?.trim().toLowerCase()
  const { data: cachedJobs, mutate } = useCachedQuery(scope ? cacheKey(scope, "settings:import-jobs") : null, fetchJobs, {
    revalidateOnFocus: false,
  })
  const jobs = useMemo(() => cachedJobs ?? [], [cachedJobs])
  const setJobs = useCallback(
    (next: (list: ImportJob[]) => ImportJob[]) => void mutate((current) => next(current ?? [])),
    [mutate],
  )

  const server = () => ({ host: host.trim(), port: Number(port) || 993, tls, username: username.trim(), password })
  const formReady = Boolean(host.trim() && username.trim() && password)

  // Poll the jobs still in progress
  const jobsRef = useRef(jobs)
  useEffect(() => { jobsRef.current = jobs }, [jobs])
  const hasActive = jobs.some(isActive)
  useEffect(() => {
    if (!hasActive) return
    const timer = setInterval(async () => {
      const active = jobsRef.current.filter(isActive)
      const updates = await Promise.all(
        active.map((job) => API.getImport(job.id).then(({ data }) => (data?.success ? data.result : null)).catch(() => null)),
      )
      const byId = new Map(updates.filter((j): j is ImportJob => !!j).map((j) => [j.id, j]))
      if (byId.size > 0) setJobs((list) => list.map((j) => byId.get(j.id) ?? j))
    }, POLL_MS)
    return () => clearInterval(timer)
  }, [hasActive, setJobs])

  const loadFolders = async () => {
    if (!formReady || busy) return
    setBusy("folders")
    try {
      const { data } = await API.importImapFolders(server())
      if (!data?.success) throw { response: { data } }
      setFolders(data.result)
      setSelected(new Set(data.result.filter((f) => f.default_selected).map((f) => f.path)))
    } catch (error) {
      toast.error(apiMessage(error, "Could not list the folders"))
    } finally {
      setBusy(null)
    }
  }

  const start = async () => {
    if (!formReady || busy) return
    setBusy("start")
    try {
      const { data } = await API.startImapImport({ ...server(), folders: folders ? [...selected] : [] })
      if (!data?.success) throw { response: { data } }
      setJobs((list) => [data.result, ...list.filter((j) => j.id !== data.result.id)])
      setPassword("")
      setFolders(null)
      toast.success("Import started")
    } catch (error) {
      toast.error(apiMessage(error, "Could not start the import"))
    } finally {
      setBusy(null)
    }
  }

  const cancel = useCallback(async (job: ImportJob) => {
    try {
      const { data } = await API.cancelImport(job.id)
      if (data?.success) setJobs((list) => list.map((j) => (j.id === job.id ? data.result : j)))
      toast.info(data?.message || "Import cancelled")
    } catch (error) {
      toast.error(apiMessage(error, "Could not cancel the import"))
    }
  }, [setJobs])

  const toggle = (path: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (on) next.add(path)
      else next.delete(path)
      return next
    })

  return (
    <div className="space-y-5 pt-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="imap-host" className="text-xs sm:text-sm">IMAP server</Label>
          <Input id="imap-host" placeholder="imap.example.com" value={host} onChange={(e) => setHost(e.target.value)} autoComplete="off" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="imap-port" className="text-xs sm:text-sm">Port</Label>
          <Input
            id="imap-port"
            inputMode="numeric"
            value={port}
            onChange={(e) => {
              const value = e.target.value.replace(/\D/g, "")
              setPort(value)
              if (value === "143") setTls(false)
              if (value === "993") setTls(true)
            }}
          />
        </div>
        <div className="flex items-center gap-2 sm:pt-7">
          <Checkbox id="imap-tls" checked={tls} onCheckedChange={(v) => setTls(v === true)} />
          <Label htmlFor="imap-tls" className="text-xs sm:text-sm font-normal cursor-pointer">
            SSL/TLS (off: STARTTLS)
          </Label>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="imap-user" className="text-xs sm:text-sm">Username</Label>
          <Input id="imap-user" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="imap-pass" className="text-xs sm:text-sm">Password or app password</Label>
          <Input id="imap-pass" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground">The password is used for this import only and is not stored.</p>

      {folders && (
        <div className="space-y-2 rounded-xl border border-border/70 p-3">
          <p className="text-xs sm:text-sm font-medium">Folders to import</p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {folders.map((f) => (
              <li key={f.path} className="flex items-center gap-2">
                <Checkbox id={`imap-f-${f.path}`} checked={selected.has(f.path)} onCheckedChange={(v) => toggle(f.path, v === true)} />
                <Label htmlFor={`imap-f-${f.path}`} className="text-xs font-normal cursor-pointer truncate">
                  {f.name || f.path}
                  <span className="text-muted-foreground"> → {f.imported_to ?? "new folder"}</span>
                </Label>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" className="rounded-xl" disabled={!formReady || !!busy} onClick={loadFolders}>
          {busy === "folders" ? "Connecting…" : folders ? "Reload folders" : "Choose folders"}
        </Button>
        <Button type="button" size="sm" className="rounded-xl" disabled={!formReady || !!busy || (folders !== null && selected.size === 0)} onClick={start}>
          {busy === "start" ? "Starting…" : "Start import"}
        </Button>
      </div>

      {jobs.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs sm:text-sm font-medium">Imports</p>
          {jobs.map((job) => {
            const done = job.imported + job.failed + job.skipped
            return (
              <div key={job.id} className="space-y-2 rounded-xl border border-border/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-medium truncate">{job.username} @ {job.host}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {job.imported} imported · {job.skipped} already here · {job.failed} failed{job.total ? ` · ${job.total} found` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant={job.status === "failed" ? "destructive" : "secondary"} className="text-[10px]">{STATUS_LABEL[job.status]}</Badge>
                    {isActive(job) && (
                      <Button type="button" size="sm" variant="ghost" className="h-7 text-xs" onClick={() => cancel(job)}>Cancel</Button>
                    )}
                  </div>
                </div>
                {job.total > 0 && <Progress value={Math.min(100, (done / job.total) * 100)} />}
                {job.error && <p className="text-destructive text-[11px]">{job.error}</p>}
                {isActive(job) && job.folders.length > 0 && (
                  <ul className="space-y-1">
                    {job.folders.map((f) => {
                      const folderDone = f.imported + f.failed + f.skipped
                      return (
                        <li key={f.path} className="text-[11px] text-muted-foreground flex items-center gap-2">
                          <span className="w-32 truncate">{f.path}</span>
                          <Progress className="h-1.5 flex-1" value={f.total ? Math.min(100, (folderDone / f.total) * 100) : 0} />
                          <span className="w-16 text-right">{folderDone}/{f.total}</span>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
