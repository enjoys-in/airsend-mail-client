"use client"

import { useEffect, useRef, useState } from "react"
import { Loader2, Play } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { mailRulesApi } from "@/lib/api/mail-rules"
import type { MailRule, RuleApplyJob } from "@/lib/types/mail-rules"
import { useMailStore } from "@/store/mails"
import { SYSTEM_FOLDER_LABELS, useRuleTargets } from "./rule-targets"
import { ACTION_LABELS } from "./rule-form"

const POLL_MS = 1500

/** "Apply to existing mail in <folder>": runs a saved rule over a folder's mail on the server, with progress. */
export function ApplyRulePanel({ rule }: { rule: MailRule }) {
  const { folders } = useRuleTargets()
  const mailboxes = useMailStore((s) => s.all_mailbox)
  // Any folder can be cleaned up, also Spam and Trash (which aren't move targets)
  const sources = [
    ...folders,
    ...(mailboxes ?? [])
      .filter((m) => m.path && ["spam", "deleted"].includes(m.path.toLowerCase()) && !folders.some((f) => f.path === m.path))
      .map((m) => ({ path: m.path, label: SYSTEM_FOLDER_LABELS[m.path.toLowerCase()] ?? m.title })),
  ]
  const [folder, setFolder] = useState("inbox")
  const [job, setJob] = useState<RuleApplyJob | null>(null)
  const [error, setError] = useState("")
  const [starting, setStarting] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  const poll = (jobId: string) => {
    timer.current = setTimeout(async () => {
      try {
        const next = await mailRulesApi.applyStatus(jobId)
        setJob(next)
        if (next.status === "queued" || next.status === "running") poll(jobId)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not read the job's progress")
      }
    }, POLL_MS)
  }

  const start = async () => {
    setStarting(true)
    setError("")
    setJob(null)
    try {
      const jobId = await mailRulesApi.apply(rule.id, folder)
      setJob({ status: "queued", processed: 0, total: 0, matched: 0 })
      poll(jobId)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start applying the rule")
    } finally {
      setStarting(false)
    }
  }

  const running = !!job && (job.status === "queued" || job.status === "running")
  const percent = job?.total ? Math.min(100, Math.round((job.processed / job.total) * 100)) : running ? 0 : 100

  return (
    <div className="space-y-4">
      <p className="text-xs sm:text-sm text-muted-foreground">
        Runs <span className="font-medium text-foreground">{rule.name}</span> on the mail already in a folder, as if it had just arrived.
        Old mail is never forwarded, redirected or auto-replied to, and header conditions don&apos;t match it.
      </p>
      <div className="flex flex-col sm:flex-row gap-2">
        <Select value={folder} onValueChange={setFolder} disabled={running || starting}>
          <SelectTrigger className="h-9 text-xs sm:text-sm sm:w-60" aria-label="Folder">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {sources.map((f) => (
              <SelectItem key={f.path} value={f.path}>{f.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="button" size="sm" className="rounded-xl h-9 gap-1.5 text-xs sm:text-sm" disabled={running || starting} onClick={start}>
          {running || starting ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
          {running ? "Applying…" : "Apply now"}
        </Button>
      </div>

      {job && (
        <div className="space-y-1.5">
          <Progress value={percent} aria-label="Progress" />
          <p className="text-[11px] sm:text-xs text-muted-foreground">
            {job.status === "failed"
              ? `Stopped: ${job.error || "the job failed"}`
              : job.status === "done"
                ? `Done: ${job.matched} of ${job.processed} messages matched${job.changed != null ? `, ${job.changed} changed` : ""}`
                : `${job.processed}${job.total ? ` of ${job.total}` : ""} messages checked, ${job.matched} matched`}
          </p>
        </div>
      )}
      {job?.status === "done" && !!job.skipped_actions?.length && (
        <p className="text-[11px] sm:text-xs text-muted-foreground">
          Not run on existing mail: {job.skipped_actions.map((t) => (ACTION_LABELS as Record<string, string>)[t]?.toLowerCase() ?? t).join(", ")}
        </p>
      )}
      {error && <p className="text-destructive text-xs sm:text-sm">{error}</p>}
    </div>
  )
}
