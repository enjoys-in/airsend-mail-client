"use client"

import axios from "axios"
import { ChevronLeft, ChevronRight, Gem, Lock, Search } from "lucide-react"
import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useToast } from "@/components/ui/use-toast"
import { API } from "@/lib/api/handler"
import { useDebounce } from "@/hooks/use-debounce"
import { EmptyState, Initials, PageHeader, PageShell, Pill, RowsSkeleton, Section, Stat, StatGrid } from "@/components/h-panel/kit"

interface PaidFeature {
  key: string
  label: string
  description: string
}

interface PaidFeatureAdmin {
  id: string
  email: string
  name: string
  plan: string
  created_at: string
  domain_count: number
  features: string[]
}

interface PaidFeaturesPage {
  features: PaidFeature[]
  admins: PaidFeatureAdmin[]
  total: number
  page: number
  page_size: number
}

/** Taking this one away also turns it off on the admin's domains: asked first. */
const WILDCARD = "wildcard_subdomains"

function errorMessage(error: unknown, fallback: string): string {
  const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message
  return message || (error instanceof Error ? error.message : fallback)
}

/**
 * h-panel, super admin only: every admin with a switch for each paid feature (users.features on the API). A change
 * applies at once. Taking wildcard subdomains away also turns it off on that admin's domains, so it asks first.
 */
export function PaidFeatures() {
  const { toast } = useToast()
  const [search, setSearch] = useState("")
  const q = useDebounce(search.trim(), 350)
  // The page belongs to its search: a new search starts at its first page
  const [paging, setPaging] = useState({ q: "", page: 1 })
  const page = paging.q === q ? paging.page : 1
  const setPage = (next: number) => setPaging({ q, page: next })
  const key = `${q}\n${page}`
  // The last answer (kept on screen while the next one loads), and which search and page it answers
  const [data, setData] = useState<PaidFeaturesPage | null>(null)
  const [answered, setAnswered] = useState<string | null>(null)
  const loading = answered !== key
  const [forbidden, setForbidden] = useState(false)
  const [failed, setFailed] = useState("")
  // "<adminId>:<feature>" while its change is on its way
  const [saving, setSaving] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<{ admin: PaidFeatureAdmin; feature: PaidFeature } | null>(null)

  useEffect(() => {
    let cancelled = false
    API.paidFeatures({ q: q || undefined, page })
      .then(({ data: body }) => {
        if (cancelled) return
        if (!body.success) throw new Error(body.message)
        setData(body.result as PaidFeaturesPage)
        setFailed("")
      })
      .catch((error) => {
        if (cancelled) return
        if (axios.isAxiosError(error) && error.response?.status === 403) setForbidden(true)
        else setFailed(errorMessage(error, "Could not load the admins"))
      })
      .finally(() => !cancelled && setAnswered(key))
    return () => {
      cancelled = true
    }
  }, [q, page, key])

  const apply = useCallback(async (admin: PaidFeatureAdmin, feature: PaidFeature, enabled: boolean) => {
    const key = `${admin.id}:${feature.key}`
    setSaving(key)
    try {
      const { data: body } = await API.setPaidFeature(admin.id, feature.key, enabled)
      if (!body.success) throw new Error(body.message)
      const updated = body.result?.admin as PaidFeatureAdmin | null
      setData((prev) =>
        prev && { ...prev, admins: prev.admins.map((a) => (a.id === admin.id ? updated ?? { ...a, features: enabled ? [...a.features, feature.key] : a.features.filter((f) => f !== feature.key) } : a)) },
      )
      toast({ title: `${feature.label} ${enabled ? "given to" : "taken from"} ${admin.email}`, description: body.message })
    } catch (error) {
      toast({ variant: "destructive", title: errorMessage(error, "Could not change the feature") })
    } finally {
      setSaving(null)
    }
  }, [toast])

  const toggle = (admin: PaidFeatureAdmin, feature: PaidFeature, enabled: boolean) => {
    if (!enabled && feature.key === WILDCARD && admin.domain_count > 0) {
      setConfirm({ admin, feature })
      return
    }
    void apply(admin, feature, enabled)
  }

  if (forbidden) {
    return (
      <PageShell>
        <PageHeader title="Paid features" description="Which admins have which paid features." />
        <Section flush>
          <EmptyState icon={Lock} title="Super admin only" description="Only the super admin can manage paid features." />
        </Section>
      </PageShell>
    )
  }

  const features = data?.features ?? []
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1

  return (
    <PageShell>
      <PageHeader
        title="Paid features"
        description="Give an admin a paid feature, or take it away. Changes apply at once, for the admin and all their domains."
      />

      <StatGrid className="mb-6 lg:grid-cols-3">
        <Stat label={q ? "Matching admins" : "Admins"} value={data?.total ?? 0} icon={Gem} loading={loading && !data} />
        {features.slice(0, 2).map((feature) => (
          <Stat
            key={feature.key}
            label={`${feature.label} (this page)`}
            value={data?.admins.filter((a) => a.features.includes(feature.key)).length ?? 0}
            loading={loading && !data}
          />
        ))}
      </StatGrid>

      <Section flush>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-4 py-3">
          <div className="relative min-w-[240px] max-w-sm flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by email or name"
              className="h-9 pl-8 text-sm"
              aria-label="Search admins"
            />
          </div>
          {features.length > 0 && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {features.map((feature) => (
                <span key={feature.key} title={feature.description}>
                  <b className="font-medium text-foreground">{feature.label}</b>: {feature.description}
                </span>
              ))}
            </div>
          )}
        </div>

        {failed ? (
          <EmptyState title="Could not load the admins" description={failed} />
        ) : loading && !data ? (
          <div className="p-4"><RowsSkeleton rows={6} /></div>
        ) : !data || data.admins.length === 0 ? (
          <EmptyState icon={Gem} title={q ? "No admin matches" : "No admins yet"} description={q ? `Nothing for “${q}”.` : undefined} />
        ) : (
          <div className="max-h-[calc(100vh-24rem)] min-h-[200px] overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-card">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5">Admin</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Domains</TableHead>
                  <TableHead>Joined</TableHead>
                  {features.map((feature) => (
                    <TableHead key={feature.key} className="pr-4" title={feature.description}>{feature.label}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody className={loading ? "opacity-60" : undefined}>
                {data.admins.map((admin) => (
                  <TableRow key={admin.id}>
                    <TableCell className="pl-5">
                      <div className="flex items-center gap-2.5">
                        <Initials text={admin.name || admin.email} />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium">{admin.name || admin.email}</div>
                          {admin.name && <div className="truncate text-xs text-muted-foreground">{admin.email}</div>}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell><Pill tone={admin.plan === "free" ? "neutral" : "violet"}>{admin.plan}</Pill></TableCell>
                    <TableCell className="text-sm tabular-nums text-muted-foreground">{admin.domain_count}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{new Date(admin.created_at).toLocaleDateString()}</TableCell>
                    {features.map((feature) => {
                      const on = admin.features.includes(feature.key)
                      return (
                        <TableCell key={feature.key} className="pr-4">
                          <Switch
                            checked={on}
                            disabled={saving === `${admin.id}:${feature.key}`}
                            onCheckedChange={(next) => toggle(admin, feature, next)}
                            aria-label={`${on ? "Take" : "Give"} ${feature.label} ${on ? "from" : "to"} ${admin.email}`}
                          />
                        </TableCell>
                      )
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {data && pages > 1 && (
          <div className="flex items-center justify-between border-t border-border/70 px-4 py-2 text-xs text-muted-foreground">
            <span>Page {data.page} of {pages}</span>
            <div className="flex gap-1">
              <Button variant="ghost" size="sm" className="h-7 px-2" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" className="h-7 px-2" disabled={page >= pages || loading} onClick={() => setPage(page + 1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </Section>

      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Take {confirm?.feature.label} from {confirm?.admin.email}?</AlertDialogTitle>
            <AlertDialogDescription>
              It is also turned off on their domains: mail to their subdomain addresses stops being delivered to the
              wildcard mailbox. They can turn it on again only once you give the feature back.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => confirm && void apply(confirm.admin, confirm.feature, false)}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              Take it away
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageShell>
  )
}
