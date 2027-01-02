"use client"

import { useEffect, useState } from "react"
import { Check, ChevronsUpDown, Loader2, Users } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { API } from "@/lib/api/handler"
import { useDebounce } from "@/hooks/use-debounce"

interface TenantOption {
  id: string
  email: string
  name: string | null
  plan: string
}

/** The tenants list's page size: past it, typing narrows the search. */
const PAGE = 50

/**
 * The analytics scope: "All tenants", or one tenant searched by email or name (GET /super/tenants?q=, the tenants
 * page's own search). The value is the tenant's id; label is what the button shows for it (its name or email).
 */
export function TenantPicker({ value, label, onChange }: {
  value: string | null
  label: string | null
  onChange: (id: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const q = useDebounce(query.trim(), 300)
  const [results, setResults] = useState<TenantOption[]>([])
  const [total, setTotal] = useState(0)
  // The search the shown results answer: loading until it is the one typed
  const [answered, setAnswered] = useState<string | null>(null)
  const loading = open && answered !== q
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    API.superTenants({ q: q || undefined })
      .then(({ data: body }) => {
        if (cancelled) return
        if (!body.success) throw new Error(body.message)
        setResults(body.result.tenants as TenantOption[])
        setTotal(Number(body.result.total) || 0)
        setFailed(false)
      })
      .catch(() => !cancelled && setFailed(true))
      .finally(() => !cancelled && setAnswered(q))
    return () => {
      cancelled = true
    }
  }, [open, q])

  const pick = (id: string | null) => {
    onChange(id)
    setOpen(false)
    setQuery("")
  }

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQuery("") }}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-label="Tenant"
          className="h-9 w-full justify-between gap-2 px-3 font-normal sm:w-64"
        >
          <span className="flex min-w-0 items-center gap-2">
            <Users className="size-4 shrink-0 text-muted-foreground" />
            <span className={cn("truncate", !value && "text-muted-foreground")}>{value ? label || "Tenant" : "All tenants"}</span>
          </span>
          <ChevronsUpDown className="size-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(24rem,calc(100vw-2rem))] p-0">
        <Command shouldFilter={false} label="Tenants">
          <CommandInput value={query} onValueChange={setQuery} placeholder="Search by email or name…" aria-label="Search tenants" />
          <CommandList className="max-h-72">
            <CommandGroup>
              <CommandItem value="__all" onSelect={() => pick(null)} className="gap-2">
                <Check className={cn("size-3.5 shrink-0", !value ? "opacity-100" : "opacity-0")} />
                <span className="font-medium">All tenants</span>
              </CommandItem>
            </CommandGroup>
            {loading && results.length === 0 ? (
              <div className="flex items-center gap-2 px-3 py-3 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" /> Searching…
              </div>
            ) : failed ? (
              <p className="px-3 py-3 text-xs text-muted-foreground">Could not search the tenants.</p>
            ) : results.length === 0 ? (
              <p className="px-3 py-3 text-xs text-muted-foreground">No tenant matches.</p>
            ) : (
              <CommandGroup heading={loading ? "Searching…" : undefined}>
                {results.map((t) => (
                  <CommandItem key={t.id} value={t.id} onSelect={() => pick(t.id)} className="gap-2">
                    <Check className={cn("size-3.5 shrink-0", t.id === value ? "opacity-100" : "opacity-0")} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{t.name || t.email}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {t.name ? `${t.email} · ` : ""}{t.plan}
                      </span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
          {total > PAGE && (
            <p className="border-t px-3 py-1.5 text-[11px] text-muted-foreground">The first {PAGE} of {total.toLocaleString()}: type to narrow them.</p>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  )
}
