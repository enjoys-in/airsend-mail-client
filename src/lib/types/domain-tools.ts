// Domain tools of the h-panel domain page (airsend-api docs/domain-tools.md): DNS diagnostics on GET /domain/:id and
// Verify, domain aliases, one-click DNS with the admin's own Cloudflare token, and BIMI.

// ─── DNS diagnostics (GET /domain/:id and Verify: `dns_diagnostics`) ─────────────────────────────────────────────

/** The stable key of a required record on GET /domain/:id (match by key, never by name). */
export type RequiredRecordKey = "MX" | "SPF" | "DKIM" | "DMARC"
export const REQUIRED_RECORD_KEYS: readonly RequiredRecordKey[] = ["MX", "SPF", "DKIM", "DMARC"]

export type DiagnosticSeverity = "error" | "warning" | "info"
export type DiagnosticRecord = RequiredRecordKey | "PROXY"

/** One stage of the staged DMARC plan (none → quarantine → reject). */
export interface DmarcStage {
    policy: "none" | "quarantine" | "reject"
    /** The TXT value for this stage. */
    value: string
    /** What to watch before moving on. */
    watch: string
    duration: string
    /** The domain's DMARC is at this stage now. */
    current: boolean
}

export interface DnsDiagnostic {
    code: string
    record: DiagnosticRecord
    severity: DiagnosticSeverity
    message: string
    /** The DNS name it is about. */
    name?: string
    /** The exact TXT value to publish (e.g. a merged SPF record). */
    fix?: string
    /** DMARC only: the staged plan. */
    steps?: DmarcStage[]
}

export interface DnsDiagnosticsResult {
    checked_at: string
    diagnostics: DnsDiagnostic[]
    summary: { errors: number; warnings: number; infos: number }
    /** null without exactly one SPF record. */
    spf_lookups: { count: number; limit: number; complete: boolean } | null
    dmarc: {
        policy: "none" | "quarantine" | "reject" | null
        pct: number
        pct_present: boolean
        rua: string[]
        record: string | null
        count: number
    }
    /** Lookups that failed (their record's diagnostics are skipped), e.g. "TXT acme.com: ESERVFAIL". */
    lookup_errors: string[]
}

// ─── Domain aliases (GET / POST / DELETE /domain/:id/aliases) ────────────────────────────────────────────────────

export interface AliasDomainRef {
    id: string
    domain_name: string
}

export interface DomainAliasesState {
    domain: AliasDomainRef & { status: string }
    /** The domain this one is an alias of (then it has no aliases and no candidates), or null. */
    alias_of: (AliasDomainRef & { created_at: string }) | null
    /** Domains routed to this one, sorted by name. */
    aliases: (AliasDomainRef & { status: string; created_at: string })[]
    /** What the "Add alias" picker offers: verified, same tenant (and organization), not an alias or primary already. */
    candidates: AliasDomainRef[]
}

// ─── One-click DNS via Cloudflare (/domain/:id/dns/cloudflare) ───────────────────────────────────────────────────

export interface CloudflareRememberedToken {
    remembered: boolean
    provider: "cloudflare"
    zone: { id: string; name: string } | null
    updated_at: string | null
    last_used_at: string | null
}

export type CloudflareActionKey =
    | "MX"
    | "SPF"
    | "DKIM"
    | "DMARC"
    | "MTA_STS_HOST"
    | "MTA_STS_TXT"
    | "TLS_RPT"
    | "AUTOCONFIG"
    | "AUTODISCOVER"
    | "SRV_SUBMISSION"
    | "SRV_IMAPS"

export type CloudflareActionOp = "create" | "update" | "noop" | "conflict"

export interface CloudflarePlannedAction {
    /** "<KEY>:<hash>": apply performs only previewed ids that still stand. */
    id: string
    key: CloudflareActionKey
    op: CloudflareActionOp
    type: "MX" | "TXT" | "CNAME" | "SRV"
    name: string
    /** The value written (create / update), or what is already right (noop). */
    content: string
    priority?: number
    data?: { priority: number; weight: number; port: number; target: string }
    proxied?: false
    record_id?: string
    /** update / conflict: what the zone has now. */
    current?: string | null
    reason: string
}

export interface CloudflarePlanWarning {
    code: "proxied" | "mx_other_provider" | "spf_multiple" | "dkim_replaced" | "cname_replaced" | "conflict"
    message: string
    name?: string
}

export interface CloudflareZone {
    id: string
    name: string
    status: string
}

export interface CloudflarePreview {
    provider: "cloudflare"
    domain: string
    zone: CloudflareZone
    token_source: "request" | "stored"
    /** A token is remembered for this domain (now). */
    remembered: boolean
    actions: CloudflarePlannedAction[]
    warnings: CloudflarePlanWarning[]
    plan_id: string
    summary: { create: number; update: number; noop: number; conflict: number }
}

export type CloudflareApplyStatus = "applied" | "already_done" | "stale" | "failed" | "conflict"

export interface CloudflareApplyResult {
    id: string
    key: string
    op: CloudflareActionOp | null
    type: string | null
    name: string | null
    status: CloudflareApplyStatus
    message: string
    record_id?: string
}

export interface CloudflareApply {
    provider: "cloudflare"
    domain: string
    zone: CloudflareZone
    results: CloudflareApplyResult[]
    summary: Record<CloudflareApplyStatus, number>
    /** Actions the zone still needs that weren't in the preview (never applied: preview again). */
    not_previewed: CloudflarePlannedAction[]
    warnings: CloudflarePlanWarning[]
    token_source: "request" | "stored"
    remembered: boolean
}

/** Body of preview (and, with action_ids, apply). Leave `token` out to use the remembered one. */
export interface CloudflareRequest {
    token?: string
    /** 32 hex characters; only when the token can't list zones. */
    zone_id?: string
    remember?: boolean
}

// ─── BIMI (/domain/:id/bimi) ─────────────────────────────────────────────────────────────────────────────────────

export interface BimiFailure {
    /** Stable: size, svg_root, version, base_profile, square_viewbox, title, root_position, script, external_ref, raster_image, animation, unsupported_element, doctype. */
    rule: string
    message: string
}

export interface BimiValidation {
    ok: boolean
    /** Bytes. */
    size: number
    failures: BimiFailure[]
    title: string | null
    view_box: string | null
}

export interface BimiCheck {
    validation: BimiValidation
    /** A fixed copy and its own validation; null when the file passes or can't be parsed as SVG. */
    normalized: { svg: string; validation: BimiValidation } | null
}

export type BimiDnsState = "ok" | "missing" | "wrong" | "unknown"

export interface BimiState {
    domain: string
    verified: boolean
    logo: { url: string; sha256: string; size: number; updated_at: string } | null
    vmc_url: string | null
    /** null until a logo is saved. */
    record: { type: "TXT"; name: string; value: string } | null
    /** null until a logo is saved. */
    dns: { state: BimiDnsState; found: string | null; message: string | null } | null
    dmarc: {
        ok: boolean
        policy: string | null
        pct: number | null
        subdomain_policy: string | null
        record: string | null
        message: string
    }
    /** The logo URL is https. */
    https: boolean
    /** verified && logo && https && dns ok && dmarc ok */
    ready: boolean
    receivers: { receiver: string; certificate_required: boolean; note: string }[]
    checked_at: string
}

/** PUT /domain/:id/bimi: a logo (file or text) and/or the certificate URL ("" or null clears it). */
export interface BimiSaveInput {
    file?: File
    svg?: string
    use_normalized?: boolean
    vmc_url?: string | null
}

// ─── Envelope ────────────────────────────────────────────────────────────────────────────────────────────────────

/** `result` of the API's `{ message, result, success }`; throws the API's message when `success` is false. */
export function unwrapResult<T>(body: unknown): T {
    const envelope = (body && typeof body === "object" ? body : {}) as { success?: boolean; message?: string; result?: unknown }
    if (envelope.success === false) throw new Error(envelope.message || "Request failed")
    return ("result" in envelope ? envelope.result : body) as T
}

/** The HTTP status of an axios error (404: this API has no such endpoint). */
export const httpStatusOf = (error: unknown): number | undefined => (error as { response?: { status?: number } })?.response?.status

/** The API's sentence for a failed request, else the fallback. */
export function apiErrorMessage(error: unknown, fallback: string): string {
    const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message
    return message || (error instanceof Error && error.message ? error.message : fallback)
}
