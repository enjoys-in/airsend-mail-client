"use client"

import { useState } from "react"
import { CheckCircle2, CircleSlash, FlaskConical, HelpCircle, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { useMailStore } from "@/store/mails"
import { mailRulesApi } from "@/lib/api/mail-rules"
import type { MailRuleInput, RuleSampleMessage, RuleTestResult } from "@/lib/types/mail-rules"
import { describeAction, describeCondition, isSendAction } from "./rule-form"
import { useFeatureAccess } from "@/hooks/use-feature-access"
import { folderDisplayName, useRuleTargets } from "./rule-targets"

const EMPTY_SAMPLE: RuleSampleMessage = { from: "", to: "", cc: "", subject: "", body: "", size: undefined, has_attachment: false }

/** "Test this rule": runs the rule (as it is in the builder, saved or not) on a message; nothing is changed. */
export function RuleTestPanel({ rule, initialMessageId }: { rule: MailRuleInput; initialMessageId?: string }) {
  const { folders } = useRuleTargets()
  // An organization member isn't shown forwards (their admin manages forwarding)
  const { isRestrictedSettings: forwardingHidden } = useFeatureAccess()
  const loadedMails = useMailStore((s) => s.all_emails)
  const mails = (loadedMails ?? []).slice(0, 50)
  const [mode, setMode] = useState<"sample" | "message">(initialMessageId || mails.length ? "message" : "sample")
  const [sample, setSample] = useState<RuleSampleMessage>(EMPTY_SAMPLE)
  const [messageId, setMessageId] = useState(initialMessageId ?? "")
  const [result, setResult] = useState<RuleTestResult | null>(null)
  const [error, setError] = useState("")
  const [running, setRunning] = useState(false)

  const setField = (patch: Partial<RuleSampleMessage>) => {
    setSample((s) => ({ ...s, ...patch }))
    setResult(null)
  }

  const run = async () => {
    setRunning(true)
    setError("")
    setResult(null)
    try {
      setResult(
        await mailRulesApi.test(
          mode === "message"
            ? { rule, message_id: messageId }
            : { rule, sample: { ...sample, size: sample.size || undefined } },
        ),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not test the rule")
    } finally {
      setRunning(false)
    }
  }

  const canRun = mode === "message" ? !!messageId : !!(sample.from || sample.to || sample.subject || sample.body)

  return (
    <div className="space-y-4">
      <Tabs value={mode} onValueChange={(v) => { setMode(v as typeof mode); setResult(null) }}>
        <TabsList className="w-full">
          <TabsTrigger value="message" className="flex-1 text-xs sm:text-sm">A message from your mail</TabsTrigger>
          <TabsTrigger value="sample" className="flex-1 text-xs sm:text-sm">A sample message</TabsTrigger>
        </TabsList>

        <TabsContent value="message" className="pt-3 space-y-2">
          {mails.length === 0 && !initialMessageId ? (
            <p className="text-xs sm:text-sm text-muted-foreground">
              Open a folder in Mail first: its messages are listed here. Or test with a sample message.
            </p>
          ) : (
            <Select value={messageId || undefined} onValueChange={(v) => { setMessageId(v); setResult(null) }}>
              <SelectTrigger className="h-9 text-xs sm:text-sm" aria-label="Message">
                <SelectValue placeholder="Choose a message" />
              </SelectTrigger>
              <SelectContent>
                {initialMessageId && !mails.some((m) => m.message_id === initialMessageId) && (
                  <SelectItem value={initialMessageId}>The message this rule was made from</SelectItem>
                )}
                {mails.map((m) => (
                  <SelectItem key={m.message_id} value={m.message_id}>
                    <span className="truncate">{m.from_email} · {m.subject || "(no subject)"}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </TabsContent>

        <TabsContent value="sample" className="pt-3 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <Input value={sample.from} placeholder="From" aria-label="From" onChange={(e) => setField({ from: e.target.value })} className="h-9 text-xs" />
            <Input value={sample.to} placeholder="To" aria-label="To" onChange={(e) => setField({ to: e.target.value })} className="h-9 text-xs" />
            <Input value={sample.cc} placeholder="Cc" aria-label="Cc" onChange={(e) => setField({ cc: e.target.value })} className="h-9 text-xs" />
          </div>
          <Input value={sample.subject} placeholder="Subject" aria-label="Subject" onChange={(e) => setField({ subject: e.target.value })} className="h-9 text-xs" />
          <Textarea value={sample.body} placeholder="Body" aria-label="Body" onChange={(e) => setField({ body: e.target.value })} className="min-h-[70px] text-xs" />
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <Label htmlFor="sample-size" className="text-xs font-normal">Size (KB)</Label>
              <Input
                id="sample-size"
                type="number"
                min={0}
                value={sample.size ? sample.size / 1024 : ""}
                onChange={(e) => setField({ size: e.target.value ? Math.round(Number(e.target.value) * 1024) : undefined })}
                className="h-8 w-24 text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <Switch id="sample-attachment" checked={!!sample.has_attachment} onCheckedChange={(v) => setField({ has_attachment: v })} />
              <Label htmlFor="sample-attachment" className="text-xs font-normal cursor-pointer">Has an attachment</Label>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <Button type="button" size="sm" className="rounded-xl h-9 gap-1.5 text-xs sm:text-sm" disabled={!canRun || running} onClick={run}>
        {running ? <Loader2 className="size-3.5 animate-spin" /> : <FlaskConical className="size-3.5" />}
        Run test
      </Button>

      {error && <p className="text-destructive text-xs sm:text-sm">{error}</p>}

      {result && (
        <div className="rounded-xl border border-border/70 bg-card/50 p-3 sm:p-4 space-y-3 text-xs sm:text-sm">
          <p className={cn("font-semibold", result.matched ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground")}>
            {result.matched ? "The rule matches this message" : "The rule doesn't match this message"}
          </p>
          <ul className="space-y-1">
            {rule.conditions.map((c, i) => {
              const entry = result.conditions.find((r) => r.index === i)
              const matched = entry?.matched ?? false
              if (entry?.supported === false)
                return (
                  <li key={i} className="flex items-start gap-2 text-muted-foreground">
                    <HelpCircle className="size-4 shrink-0" aria-label="Not checked" />
                    <span>{describeCondition(c)}: not checked on stored messages (their headers aren&apos;t kept). Test it with a sample message.</span>
                  </li>
                )
              return (
                <li key={i} className="flex items-start gap-2">
                  {matched ? (
                    <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-label="Matched" />
                  ) : (
                    <CircleSlash className="size-4 shrink-0 text-muted-foreground" aria-label="Not matched" />
                  )}
                  <span className={cn(!matched && "text-muted-foreground")}>{describeCondition(c)}</span>
                </li>
              )
            })}
          </ul>
          <div className="border-t border-border/40 pt-2">
            <p className="text-muted-foreground mb-1">Actions that would run</p>
            {result.actions.some((a) => !(forwardingHidden && isSendAction(a.type))) ? (
              <p>
                {result.actions
                  .filter((a) => !(forwardingHidden && isSendAction(a.type)))
                  .map((a) => describeAction(a, (p) => folderDisplayName(p, folders)))
                  .join(", ")}
                {result.stopped && ", then stop processing more rules"}
              </p>
            ) : (
              <p className="text-muted-foreground">None</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
