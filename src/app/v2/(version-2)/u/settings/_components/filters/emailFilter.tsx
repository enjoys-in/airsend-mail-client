"use client"

import { useEffect, useState } from "react"
import {
  ChevronRight,
  Copy,
  FlaskConical,
  GripVertical,
  ListFilter,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  ShieldBan,
  Sparkles,
  Trash2,
} from "lucide-react"
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core"
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Skeleton } from "@/components/ui/skeleton"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { useSettingsStore } from "@/store/settings"
import { useAppSelector } from "@/store/hooks"
import { useCachedQuery } from "@/hooks/use-cached-query"
import { useFeatureAccess } from "@/hooks/use-feature-access"
import { mailRulesApi, mailRulesKey } from "@/lib/api/mail-rules"
import type { MailRule } from "@/lib/types/mail-rules"
import { SettingsPageHeader, SettingsSection } from "../shared"
import {
  describeRule,
  duplicateRule,
  isSendAction,
  emptyRuleForm,
  formToRule,
  moveItem,
  ruleFormFromMessage,
  ruleToForm,
  type RuleForm,
} from "./rule-form"
import { folderDisplayName, useRuleTargets } from "./rule-targets"
import { RuleBuilder } from "./ruleBuilder"
import { RuleTestPanel } from "./ruleTestPanel"
import { ApplyRulePanel } from "./applyRulePanel"
import { useForwardTargets } from "./forwardTargetBadge"
import { forwardAddressStatus } from "@/lib/api/forward-targets"

/** Query params "Create rule from this message" opens this page with (/v2/u/settings?rule_from=…#filters). */
const PREFILL_PARAMS = ["rule_from", "rule_subject", "rule_message_id"] as const

type Editing = { form: RuleForm; messageId?: string; view: "edit" | "test" }

/** "Create rule from this message": the builder pre-filled from the URL (the page only renders in the browser). */
function editingFromUrl(): Editing | null {
  if (typeof window === "undefined") return null
  const params = new URLSearchParams(window.location.search)
  if (!PREFILL_PARAMS.some((p) => params.has(p))) return null
  return {
    form: ruleFormFromMessage(params.get("rule_from"), params.get("rule_subject")),
    messageId: params.get("rule_message_id") ?? undefined,
    view: "edit",
  }
}

function SortableRule({
  rule,
  describe,
  busy,
  onToggle,
  onEdit,
  onDuplicate,
  onTest,
  onApply,
  onDelete,
}: {
  rule: MailRule
  describe: (rule: MailRule) => string
  busy: boolean
  onToggle: (enabled: boolean) => void
  onEdit: () => void
  onDuplicate: () => void
  onTest: () => void
  onApply: () => void
  onDelete: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: rule.id })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "flex items-center gap-2 sm:gap-3 p-2.5 sm:p-3 rounded-xl border border-border/70 bg-background/50",
        isDragging && "relative z-10 shadow-md bg-background",
        !rule.enabled && "opacity-70",
      )}
    >
      <button
        type="button"
        className="shrink-0 cursor-grab touch-none text-muted-foreground hover:text-foreground active:cursor-grabbing"
        aria-label={`Reorder ${rule.name}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-4" />
      </button>
      <Switch checked={rule.enabled} disabled={busy} onCheckedChange={onToggle} aria-label={`${rule.enabled ? "Disable" : "Enable"} ${rule.name}`} />
      <button type="button" className="min-w-0 flex-1 text-left space-y-0.5" onClick={onEdit}>
        <p className="text-xs sm:text-sm font-medium text-foreground truncate">{rule.name}</p>
        <p className="text-[11px] sm:text-xs text-muted-foreground line-clamp-2">{describe(rule)}</p>
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0 rounded-lg text-muted-foreground" aria-label={`Actions for ${rule.name}`}>
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onSelect={onEdit}><Pencil className="size-4" />Edit</DropdownMenuItem>
          <DropdownMenuItem onSelect={onDuplicate} disabled={busy}><Copy className="size-4" />Duplicate</DropdownMenuItem>
          <DropdownMenuItem onSelect={onTest}><FlaskConical className="size-4" />Test this rule</DropdownMenuItem>
          <DropdownMenuItem onSelect={onApply}><Play className="size-4" />Apply to existing mail</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={onDelete} disabled={busy} className="text-destructive focus:text-destructive">
            <Trash2 className="size-4" />Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  )
}

export default function EmailFilters({ email }: { email: string }) {
  const setActiveItem = useSettingsStore((s) => s.setActiveItem)
  const accountEmail = useAppSelector((s) => s.accounts.currAccount?.email)?.trim().toLowerCase() || email.trim().toLowerCase()
  // Shown at once from the shared cache, refreshed from the API in the background; every change writes the server's answer
  const rulesQuery = useCachedQuery(accountEmail ? mailRulesKey(accountEmail) : null, mailRulesApi.fetcher, { revalidateOnFocus: false })
  const rules = rulesQuery.data
  const { folders } = useRuleTargets()
  // An organization member sets their own rules, but their admin manages forwarding: forwards aren't shown to them
  const { isRestrictedSettings: forwardingHidden } = useFeatureAccess()
  const describe = (rule: MailRule) => describeRule(rule, (p) => folderDisplayName(p, folders), { hideForwards: forwardingHidden })
  // Saving a rule with a new forward/redirect address makes the server mail it a confirmation link
  const forwardTargets = useForwardTargets(!forwardingHidden)
  const sendsMail = (rule: Pick<MailRule, "actions">) => rule.actions.some((a) => a.type === "forward" || a.type === "redirect")

  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState<Editing | null>(editingFromUrl)
  const [testing, setTesting] = useState<MailRule | null>(null)
  const [applying, setApplying] = useState<MailRule | null>(null)
  const [deleting, setDeleting] = useState<MailRule | null>(null)

  // The builder opened from the prefill params: drop them, so a reload doesn't open it again
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (!PREFILL_PARAMS.some((p) => params.has(p))) return
    PREFILL_PARAMS.forEach((p) => params.delete(p))
    const query = params.toString()
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`)
  }, [])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  /**
   * Runs one change on the server and shows the list it answers with. `optimistic`: the list to show meanwhile
   * (put back if the call fails); null waits for the server (new rules get their id there).
   */
  const persist = async (optimistic: MailRule[] | null, call: () => Promise<MailRule[]>, failure: string): Promise<boolean> => {
    const previous = rules ?? []
    setBusy(true)
    if (optimistic) await rulesQuery.mutate(optimistic)
    try {
      await rulesQuery.mutate(await call())
      return true
    } catch (err) {
      await rulesQuery.mutate(previous)
      toast.error(err instanceof Error && err.message ? err.message : failure)
      return false
    } finally {
      setBusy(false)
    }
  }

  const saveForm = async (form: RuleForm) => {
    const rule = formToRule(form)
    const list = rules ?? []
    const id = rule.id
    const exists = !!id && list.some((r) => r.id === id)
    const saved = exists
      ? await persist(list.map((r) => (r.id === id ? { ...rule, id } : r)), () => mailRulesApi.update(id, rule), "Could not save the rule")
      : await persist(null, () => mailRulesApi.create(rule), "Could not create the rule")
    if (saved) {
      setEditing(null)
      // Addresses that weren't known before this save have just been mailed a confirmation link
      // (none for an organization member: they add no forwards)
      const linked = forwardingHidden ? [] : rule.actions.flatMap((a) =>
        (a.type === "forward" || a.type === "redirect") && forwardAddressStatus(forwardTargets.data, a.to) === "unknown" ? [a.to] : [],
      )
      if (!forwardingHidden && sendsMail(rule)) void forwardTargets.revalidate()
      toast.success(exists ? "Rule updated" : "Rule created", linked.length
        ? { description: `A confirmation link was sent to ${linked.join(", ")}. Nothing is forwarded until it is clicked.` }
        : undefined)
    }
  }

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const list = rules ?? []
    if (!over || active.id === over.id) return
    const from = list.findIndex((r) => r.id === active.id)
    const to = list.findIndex((r) => r.id === over.id)
    const next = moveItem(list, from, to)
    void persist(next, () => mailRulesApi.reorder(next.map((r) => r.id)), "Could not reorder the rules")
  }

  const editingNames = (id: string) => (rules ?? []).filter((r) => r.id !== id).map((r) => r.name)

  return (
    <div className="w-full space-y-8 animate-in fade-in duration-150">
      <SettingsPageHeader
        title="Rules"
        description="When a message arrives, the mail server runs these rules from top to bottom."
        icon={<ListFilter className="size-5" />}
        badge={<Badge variant="outline" className="text-xs font-normal">Runs on the server</Badge>}
      />

      <div className="space-y-6">
        <SettingsSection
          title="Your rules"
          description="Drag to change the order. A rule with “Stop processing more rules” skips the rules below it."
          icon={<Sparkles className="size-4" />}
          action={
            <Button size="sm" className="h-8 rounded-xl text-xs sm:text-sm gap-1.5" onClick={() => setEditing({ form: emptyRuleForm(), view: "edit" })}>
              <Plus className="size-3.5" />
              New rule
            </Button>
          }
        >
          {rulesQuery.isLoading ? (
            <div className="space-y-2 py-2">
              <Skeleton className="h-14 w-full rounded-xl" />
              <Skeleton className="h-14 w-full rounded-xl" />
            </div>
          ) : !rules?.length ? (
            <div className="py-6 text-center space-y-1">
              <p className="text-xs sm:text-sm text-foreground">No rules yet</p>
              <p className="text-[11px] sm:text-xs text-muted-foreground">
                {rulesQuery.error
                  ? "Could not load your rules."
                  : forwardingHidden
                    ? "Sort, label or answer incoming mail automatically."
                    : "Sort, label, forward or answer incoming mail automatically."}
              </p>
              {!!rulesQuery.error && (
                <Button variant="outline" size="sm" className="mt-2 h-8 rounded-xl text-xs" onClick={() => void rulesQuery.revalidate()}>
                  Try again
                </Button>
              )}
            </div>
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
              <SortableContext items={rules.map((r) => r.id)} strategy={verticalListSortingStrategy}>
                <ul className="space-y-2 py-1">
                  {rules.map((rule) => (
                    <SortableRule
                      key={rule.id}
                      rule={rule}
                      describe={describe}
                      busy={busy}
                      onToggle={(enabled) =>
                        void persist(
                          rules.map((r) => (r.id === rule.id ? { ...r, enabled } : r)),
                          () => mailRulesApi.update(rule.id, { enabled }),
                          enabled ? "Could not enable the rule" : "Could not disable the rule",
                        )
                      }
                      onEdit={() => setEditing({ form: ruleToForm(rule), view: "edit" })}
                      onDuplicate={() => {
                        // The copy is added at the end (the server's id first), then moved under the original
                        const copy = duplicateRule(rule, rules.map((r) => r.name))
                        // An organization member's copy leaves out the forwards (they add none; the API refuses them)
                        if (forwardingHidden) copy.actions = copy.actions.filter((a) => !isSendAction(a.type))
                        void persist(null, async () => {
                          const after = await mailRulesApi.create(copy)
                          const added = after.find((r) => !rules.some((old) => old.id === r.id))
                          const at = after.findIndex((r) => r.id === rule.id) + 1
                          if (!added || at <= 0 || after[at]?.id === added.id) return after
                          const ordered = [...after.filter((r) => r.id !== added.id)]
                          ordered.splice(at, 0, added)
                          return mailRulesApi.reorder(ordered.map((r) => r.id))
                        }, "Could not duplicate the rule")
                      }}
                      onTest={() => setTesting(rule)}
                      onApply={() => setApplying(rule)}
                      onDelete={() => setDeleting(rule)}
                    />
                  ))}
                </ul>
              </SortableContext>
            </DndContext>
          )}
        </SettingsSection>

        {/* Spam, Block & Allow Lists */}
        <SettingsSection
          title="Spam, Block & Allow Lists"
          description="Senders you always block or always trust are kept with the rest of your mail settings"
          icon={<ShieldBan className="size-4" />}
        >
          <div className="pt-1 flex justify-start">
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
        </SettingsSection>
      </div>

      {/* Create / edit (and test before saving) */}
      <Dialog open={!!editing} onOpenChange={(open) => !open && !busy && setEditing(null)}>
        <DialogContent
          className="w-full max-w-3xl max-h-[90vh] overflow-y-auto"
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>{editing?.view === "test" ? "Test this rule" : editing?.form.id ? "Edit rule" : "New rule"}</DialogTitle>
            <DialogDescription>
              {editing?.view === "test"
                ? "See which conditions match a message and what the rule would do. Nothing is changed."
                : "Choose what to look for in a new message, then what to do with it."}
            </DialogDescription>
          </DialogHeader>
          {editing && (editing.view === "edit" ? (
            <RuleBuilder
              key={editing.form.id || "new"}
              initial={editing.form}
              otherNames={editingNames(editing.form.id)}
              saving={busy}
              onSave={saveForm}
              onCancel={() => setEditing(null)}
              onTest={(form) => setEditing({ ...editing, form, view: "test" })}
            />
          ) : (
            <div className="space-y-4">
              <RuleTestPanel rule={formToRule(editing.form)} initialMessageId={editing.messageId} />
              <div className="flex justify-end">
                <Button variant="outline" size="sm" className="rounded-xl h-9 text-xs sm:text-sm" onClick={() => setEditing({ ...editing, view: "edit" })}>
                  Back to the rule
                </Button>
              </div>
            </div>
          ))}
        </DialogContent>
      </Dialog>

      <Dialog open={!!testing} onOpenChange={(open) => !open && setTesting(null)}>
        <DialogContent className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Test “{testing?.name}”</DialogTitle>
            <DialogDescription>See which conditions match a message and what the rule would do. Nothing is changed.</DialogDescription>
          </DialogHeader>
          {testing && <RuleTestPanel rule={testing} />}
        </DialogContent>
      </Dialog>

      <Dialog open={!!applying} onOpenChange={(open) => !open && setApplying(null)}>
        <DialogContent className="w-full max-w-lg">
          <DialogHeader>
            <DialogTitle>Apply to existing mail</DialogTitle>
            <DialogDescription>Choose the folder whose messages the rule should run on.</DialogDescription>
          </DialogHeader>
          {applying && <ApplyRulePanel rule={applying} />}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleting?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>New mail won&apos;t be checked against this rule any more. Mail it already sorted stays where it is.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                const target = deleting
                setDeleting(null)
                if (target)
                  void persist((rules ?? []).filter((r) => r.id !== target.id), () => mailRulesApi.remove(target.id), "Could not delete the rule")
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
