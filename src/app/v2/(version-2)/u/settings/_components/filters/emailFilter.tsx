"use client"

import { useState } from "react"
import { ChevronRight, Filter, ShieldBan, Plus, Sparkles, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { AddFilterDialog } from "./addFilterDialog"
import { useSettingsStore } from "@/store/settings"
import { SettingsPageHeader, SettingsSection } from "../shared"
import { Badge } from "@/components/ui/badge"
import { airsendDB } from "@/db"
import { toast } from "sonner"
import type { SieveAction, SieveCondition, SieveFilters, SieveRule } from "@/lib/types/sieve-filters"

const FIELD_NAMES: Record<string, string> = { SubjectContains: "subject", FromContains: "sender", ToContains: "recipient" }

function describeCondition(c: SieveCondition): string {
  if (c.type === "Not") return describeCondition(c.condition).replace(" contains ", " does not contain ")
  if ("conditions" in c) return c.conditions.map(describeCondition).join(c.type === "AllOf" ? " and " : " or ")
  return `${FIELD_NAMES[c.type] ?? c.type} contains "${c.value}"`
}

function describeAction(a: SieveAction): string {
  switch (a.type) {
    case "MoveToFolder": return `move to ${a.value}`
    case "MarkAsSeen": return "mark as read"
    case "MarkAsUnseen": return "mark as unread"
    case "MarkAsAnswered": return "mark as answered"
    case "StopProcessing": return "stop other filters"
  }
}

const describeRule = (r: SieveRule) =>
  `If ${r.condition ? describeCondition(r.condition) : "any mail"}: ${(r.actions ?? []).map(describeAction).join(", ")}`

export default function EmailFilters({ email }: { email: string }) {
  const setActiveItem = useSettingsStore((s) => s.setActiveItem)
  const settings = useSettingsStore((s) => s.settings)
  const setSettings = useSettingsStore((s) => s.setSettings)
  const [addOpen, setAddOpen] = useState(false)
  const filters = Object.entries(settings?.sieve_filters ?? {}).filter(([, rules]) => Array.isArray(rules) && rules.length > 0)

  // The API merges filters by name: a filter is deleted by saving its name with no rules
  const deleteFilter = async (name: string) => {
    const next: SieveFilters = { ...(settings?.sieve_filters ?? {}), [name]: [] }
    try {
      await airsendDB.updateNestedItem("settings", email, "settings.sieve_filters", next as any)
      setSettings({ sieve_filters: next })
    } catch {
      toast.error("Could not delete the filter")
    }
  }

  return (
    <div className="w-full space-y-8 animate-in fade-in duration-150">
      <SettingsPageHeader
        title="Filters"
        description="Create automated email triage rules that run on the mail server."
        icon={<Filter className="size-5" />}
        badge={<Badge variant="outline" className="text-xs font-normal">Rules Engine</Badge>}
      />

      <div className="space-y-6">
        {/* Custom Filters Section */}
        <SettingsSection
          title="Automated Rule Filters"
          description="Automatically move, mark, or route incoming messages matching defined conditions"
          icon={<Sparkles className="size-4" />}
          action={
            <div className="flex items-center gap-2">
              <Dialog open={addOpen} onOpenChange={setAddOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" className="h-8 rounded-xl text-xs sm:text-sm gap-1.5">
                    <Plus className="size-3.5" />
                    Add Filter
                  </Button>
                </DialogTrigger>
                <DialogContent
                  className="w-full max-w-3xl max-h-[90vh] overflow-y-auto"
                  onPointerDownOutside={(e) => e.preventDefault()}
                  onInteractOutside={(e) => e.preventDefault()}
                >
                  <DialogHeader>
                    <DialogTitle>Add Custom Email Filter</DialogTitle>
                    <DialogDescription>
                      Define IF conditions and THEN actions to automatically process incoming emails.
                    </DialogDescription>
                  </DialogHeader>
                  <AddFilterDialog email={email} onClose={() => setAddOpen(false)} />
                </DialogContent>
              </Dialog>
            </div>
          }
        >
          <div className="py-4 text-center sm:text-left space-y-2">
            <p className="text-xs sm:text-sm text-muted-foreground">
              Filters run on the mail server as new messages arrive.
            </p>
            {filters.length > 0 && (
              <ul className="space-y-2 pt-2 text-left">
                {filters.map(([name, rules]) => (
                  <li key={name} className="flex items-start justify-between gap-3 p-3 rounded-xl border border-border/70 bg-background/50">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs sm:text-sm font-medium text-foreground truncate">{name}</p>
                      {rules.map((rule, i) => (
                        <p key={i} className="text-[11px] sm:text-xs text-muted-foreground">{describeRule(rule)}</p>
                      ))}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 shrink-0 rounded-lg text-muted-foreground hover:text-destructive"
                      onClick={() => deleteFilter(name)}
                      aria-label={`Delete filter ${name}`}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </SettingsSection>

        {/* Spam, Block & Allow Lists */}
        <SettingsSection
          title="Spam, Block & Allow Lists"
          description="Take control over sender reputations and domain delivery policies"
          icon={<ShieldBan className="size-4" />}
        >
          <div className="space-y-4 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl border border-border/70 bg-background/50 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">Spam List</span>
                  <Badge variant="secondary" className="text-[10px]">Filter</Badge>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Prevents junk mail and promotional noise from filling your inbox
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-border/70 bg-background/50 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">Block List</span>
                  <Badge variant="destructive" className="text-[10px]">Reject</Badge>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Stops phishing, fraudulent, or unwanted domains before delivery
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-border/70 bg-background/50 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">Allow List</span>
                  <Badge variant="outline" className="text-[10px] text-emerald-600 dark:text-emerald-400 border-emerald-500/30">Trusted</Badge>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Ensures mission-critical messages never end up in spam
                </p>
              </div>
            </div>

            <div className="pt-2 flex justify-start">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActiveItem("email-config")}
                className="h-9 rounded-xl text-xs sm:text-sm gap-1.5 font-normal"
              >
                <span>Manage sender & domain lists in Email Config</span>
                <ChevronRight className="size-3.5" />
              </Button>
            </div>
          </div>
        </SettingsSection>
      </div>
    </div>
  )
}
