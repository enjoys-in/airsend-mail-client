// DMARC aggregate and TLS reports of a domain (airsend-api docs/dmarc-reports.md): the h-panel domain page's Reports
// tab. Admin router, the admin who added the domain only (403 otherwise). No data yet is a 200 with zeros
// (`has_reports: false`), never a 404: a 404 means the API has no such route (hide the tab).

export type DmarcPolicy = "none" | "quarantine" | "reject"

export interface ReportRange {
    from: string
    to: string
    days: number
}

export interface PublishedPolicy {
    p: DmarcPolicy | string | null
    sp: DmarcPolicy | string | null
    pct: number | null
    adkim: string | null
    aspf: string | null
}

/** aligned: passes DMARC. unaligned_service: SPF or DKIM passes for another domain (a real service not set up yet). failing: nothing passes. */
export type SourceKind = "aligned" | "unaligned_service" | "failing"

export interface SourceRow {
    source_ip: string
    /** Reverse DNS, null when none or not answered in time. */
    ptr: string | null
    messages: number
    dmarc_pass: number
    dmarc_fail: number
    pass_rate: number | null
    dkim_aligned: number
    spf_aligned: number
    quarantined: number
    rejected: number
    header_from: string[]
    envelope_from: string[]
    reporters: number
    last_seen: string | null
    kind: SourceKind
}

export interface DmarcSeriesDay {
    date: string
    messages: number
    dmarc_pass: number
    dkim_aligned: number
    spf_aligned: number
    quarantined: number
    rejected: number
    pass_rate: number | null
}

export interface DmarcReporter {
    org_name: string
    email: string | null
    reports: number
    messages: number
    last_report_at: string | null
}

export type ReadinessBlockerCode = "no_reports" | "few_messages" | "few_days" | "pass_rate_low" | "unaligned_services" | "pct_partial"

export interface DmarcReadiness {
    window_days: number
    current_policy: DmarcPolicy | null
    next_policy: DmarcPolicy | null
    ready: boolean
    pass_rate: number | null
    messages: number
    days_with_reports: number
    thresholds: { pass_rate: number; min_messages: number; min_days: number }
    blockers: { code: ReadinessBlockerCode | string; message: string }[]
    sources_to_review: { source_ip: string; messages: number; dmarc_fail: number; kind: SourceKind; header_from: string[] }[]
    /** The staged plan's next record (AirSend's rua first, the current rua kept); null at reject. */
    next_record: string | null
    message: string
}

export interface DmarcSummary {
    domain: string
    range: ReportRange
    retention_days: number
    /** false until the first report for this domain was stored (show setup help). */
    has_reports: boolean
    reporting: {
        address: string
        record: string | null
        /** null when the lookup failed. */
        includes_address: boolean | null
        rua: string[]
        authorization_record: { type: string; name: string; value: string } | null
    }
    totals: {
        messages: number
        dmarc_pass: number
        dmarc_fail: number
        pass_rate: number | null
        dkim_aligned: number
        dkim_aligned_rate: number | null
        spf_aligned: number
        spf_aligned_rate: number | null
        quarantined: number
        rejected: number
        reports: number
        reporters: number
        sources: number
    }
    policy: (PublishedPolicy & { as_of: string | null }) | null
    series: DmarcSeriesDay[]
    top_sources: SourceRow[]
    failing_sources: SourceRow[]
    reporters: DmarcReporter[]
    readiness: DmarcReadiness | null
}

export interface DmarcReportItem {
    id: string
    org_name: string
    reporter_email: string | null
    report_id: string
    begin_at: string
    end_at: string
    policy: PublishedPolicy | null
    messages: number
    dmarc_pass: number
    pass_rate: number | null
    dkim_aligned: number
    spf_aligned: number
    records: number
    errors: string[]
    received_at: string | null
}

export interface DmarcReportList {
    domain: string
    range: ReportRange
    items: DmarcReportItem[]
    page: number
    limit: number
    total: number
}

export interface DmarcRecordRow {
    source_ip: string
    ptr: string | null
    count: number
    disposition: "none" | "quarantine" | "reject" | string
    dkim_aligned: boolean
    spf_aligned: boolean
    dmarc_pass: boolean
    header_from: string | null
    envelope_from: string | null
    envelope_to: string | null
    reasons: { type: string; comment: string | null }[]
    dkim_auth: { domain: string; selector: string | null; result: string }[]
    spf_auth: { domain: string; scope: string | null; result: string }[]
}

export interface DmarcReportDetail {
    report: DmarcReportItem
    records: DmarcRecordRow[]
    records_total: number
}

export interface TlsSummary {
    domain: string
    range: ReportRange
    address: string
    totals: { successful: number; failed: number; sessions: number; failure_rate: number | null; reports: number; reporters: number }
    policy_types: Record<string, number>
    failure_types: { result_type: string; sessions: number; reporters: number }[]
    failing_mtas: { sending_mta_ip: string | null; receiving_mx_hostname: string | null; result_type: string; sessions: number; last_seen: string | null }[]
    series: { date: string; successful: number; failed: number }[]
    reports: { id: string; org_name: string; report_id: string; begin_at: string; end_at: string; successful: number; failed: number; policy_types: string[] }[]
}

/** The range the dashboard asks for: the last N days (the API also takes from/to). */
export type ReportDays = 7 | 30 | 90
