// GET / PUT /api/v1/admin/domain/:id/mail-services (airsend-api docs/mail-services.md): MTA-STS, TLS-RPT,
// mail-app autoconfiguration and SRV records of one domain, with what DNS has now.

export type MtaStsMode = "off" | "none" | "testing" | "enforce"
export const MTA_STS_MODES: readonly MtaStsMode[] = ["off", "none", "testing", "enforce"]

/** ok: every record right · error: one is wrong · unknown: a lookup failed · missing: the rest · unavailable: domain not verified. */
export type MailServiceStatus = "off" | "ok" | "missing" | "error" | "unknown" | "unavailable"

export type RecordState = "ok" | "missing" | "wrong" | "unknown"

export interface MailServiceRecord {
    type: string
    name: string
    value: string
    ok: boolean
    state: RecordState
    /** What DNS has now (CNAME target, addresses, TXT text, MX / SRV list), null when nothing. */
    found: string | null
    /** null when ok, else a sentence to show as is. */
    message: string | null
    /** SRV only. */
    priority?: number
    weight?: number
    port?: number
    target?: string
}

export interface MailServicesState {
    domain: string
    /** false: everything listed, nothing checked, PUT refused. */
    verified: boolean
    target: string
    checked_at: string | null
    mta_sts: {
        mode: MtaStsMode
        /** null until MTA-STS was first turned on. */
        policy_id: string | null
        /** null when off. */
        policy: string | null
        policy_url: string
        max_age: number | null
        /** The policy is reachable now. */
        served: boolean
        status: MailServiceStatus
        records: MailServiceRecord[]
        /** The API says every MTA-STS record is right (MX included) and a policy id exists. null when an older API doesn't send it. */
        ready_to_enforce: boolean | null
    }
    tls_rpt: {
        address: string
        status: MailServiceStatus
        records: MailServiceRecord[]
    }
    autoconfig: {
        status: MailServiceStatus
        served: { autoconfig: boolean; autodiscover: boolean }
        thunderbird_url: string
        outlook_url: string
        records: MailServiceRecord[]
    }
    srv_status: MailServiceStatus
    srv: MailServiceRecord[]
}

const STATUSES: readonly MailServiceStatus[] = ["off", "ok", "missing", "error", "unknown", "unavailable"]
const STATES: readonly RecordState[] = ["ok", "missing", "wrong", "unknown"]

type Raw = Record<string, unknown>

const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {})
const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback)
const strOrNull = (v: unknown): string | null => (typeof v === "string" && v ? v : null)
const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined)
const status = (v: unknown): MailServiceStatus => (STATUSES.includes(v as MailServiceStatus) ? (v as MailServiceStatus) : "unknown")

function readRecord(value: unknown): MailServiceRecord {
    const r = obj(value)
    const state: RecordState = STATES.includes(r.state as RecordState) ? (r.state as RecordState) : r.ok === true ? "ok" : "unknown"
    return {
        type: str(r.type),
        name: str(r.name),
        value: str(r.value),
        ok: state === "ok",
        state,
        found: strOrNull(r.found),
        message: strOrNull(r.message),
        priority: num(r.priority),
        weight: num(r.weight),
        port: num(r.port),
        target: typeof r.target === "string" ? r.target : undefined,
    }
}

const records = (v: unknown): MailServiceRecord[] => (Array.isArray(v) ? v.map(readRecord) : [])

/** Reads an answer (bare or in the API's `{ success, result }` envelope) into a full `MailServicesState`. */
export function readMailServicesState(value: unknown): MailServicesState {
    const outer = obj(value)
    const raw = "result" in outer && outer.result && typeof outer.result === "object" ? obj(outer.result) : outer
    const sts = obj(raw.mta_sts)
    const rpt = obj(raw.tls_rpt)
    const auto = obj(raw.autoconfig)
    const served = obj(auto.served)
    return {
        domain: str(raw.domain),
        verified: raw.verified === true,
        target: str(raw.target),
        checked_at: strOrNull(raw.checked_at),
        mta_sts: {
            mode: MTA_STS_MODES.includes(sts.mode as MtaStsMode) ? (sts.mode as MtaStsMode) : "off",
            policy_id: strOrNull(sts.policy_id),
            policy: strOrNull(sts.policy),
            policy_url: str(sts.policy_url),
            max_age: num(sts.max_age) ?? null,
            served: sts.served === true,
            status: status(sts.status),
            records: records(sts.records),
            ready_to_enforce: typeof sts.ready_to_enforce === "boolean" ? sts.ready_to_enforce : null,
        },
        tls_rpt: {
            address: str(rpt.address),
            status: status(rpt.status),
            records: records(rpt.records),
        },
        autoconfig: {
            status: status(auto.status),
            served: { autoconfig: served.autoconfig === true, autodiscover: served.autodiscover === true },
            thunderbird_url: str(auto.thunderbird_url),
            outlook_url: str(auto.outlook_url),
            records: records(auto.records),
        },
        srv_status: status(raw.srv_status),
        srv: records(raw.srv),
    }
}
