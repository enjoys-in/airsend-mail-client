"use client"

import moment from "moment"
import { CheckCircle2, ExternalLink, Loader2, PlugZap, XCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Panel, Pill } from "../../_components/kit"
import { ssoStartHref, type SsoSettings, type SsoTestResult } from "@/lib/types/sso"

/**
 * The side column: where SSO stands (on, required, last test), Test connection with each check's result, and a link
 * to try a real sign-in (the test checks the provider's configuration, not a sign-in).
 */
export function StatusPanel({
    settings,
    result,
    testing,
    onTest,
    canTest,
}: {
    settings: SsoSettings
    result: SsoTestResult | null
    testing: boolean
    onTest: () => void
    canTest: boolean
}) {
    const c = settings.config
    const status = !c ? (
        <Pill>Not set up</Pill>
    ) : c.require_sso && settings.available ? (
        <Pill tone="green">Required</Pill>
    ) : c.enabled && settings.available ? (
        <Pill tone="green">On</Pill>
    ) : c.enabled ? (
        <Pill tone="amber">Paused (plan)</Pill>
    ) : (
        <Pill>Off</Pill>
    )
    const tryHref = c?.enabled && settings.start_url && typeof window !== "undefined" ? ssoStartHref(settings.start_url, window.location.host) : null

    return (
        <Panel className="space-y-4 p-5">
            <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-medium">Status</h2>
                {status}
            </div>
            {c && (
                <dl className="space-y-1.5 text-xs">
                    <div className="flex justify-between gap-2">
                        <dt className="text-muted-foreground">Protocol</dt>
                        <dd>{c.provider === "saml" ? "SAML 2.0" : "OpenID Connect"}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                        <dt className="text-muted-foreground">Domains</dt>
                        <dd>{c.allowed_domain_ids.length}</dd>
                    </div>
                    {c.updated_at && (
                        <div className="flex justify-between gap-2">
                            <dt className="text-muted-foreground">Saved</dt>
                            <dd>{moment(c.updated_at).fromNow()}</dd>
                        </div>
                    )}
                    {c.last_test && (
                        <div className="flex justify-between gap-2">
                            <dt className="text-muted-foreground">Last test</dt>
                            <dd className={c.last_test.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}>
                                {c.last_test.ok ? "Passed" : "Failed"} {moment(c.last_test.at).fromNow()}
                            </dd>
                        </div>
                    )}
                </dl>
            )}
            {c?.last_test && !c.last_test.ok && c.last_test.message && !result && <p className="text-xs text-red-700 dark:text-red-400">{c.last_test.message}</p>}

            <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={onTest} disabled={testing || !canTest}>
                    {testing ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <PlugZap className="mr-1.5 h-3.5 w-3.5" />}
                    Test connection
                </Button>
                {tryHref && (
                    <Button asChild variant="ghost" size="sm">
                        <a href={tryHref} target="_blank" rel="noopener noreferrer">
                            Try signing in
                            <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                        </a>
                    </Button>
                )}
            </div>
            {tryHref && <p className="text-[11px] text-muted-foreground">Try signing in opens webmail in a new tab: use a test mailbox on an SSO domain.</p>}

            {result && (
                <div className="space-y-2 border-t border-border/70 pt-4">
                    <p className="text-xs font-medium">{result.ok ? "The connection works" : "Some checks failed"}</p>
                    <ul className="space-y-1.5">
                        {result.checks.map((check) => (
                            <li key={check.key} className="flex items-start gap-2 text-xs">
                                {check.ok ? (
                                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                ) : (
                                    <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
                                )}
                                <span className={check.ok ? "text-muted-foreground" : "text-foreground"}>{check.message}</span>
                            </li>
                        ))}
                    </ul>
                    {result.saml && (
                        <dl className="space-y-1 rounded-md bg-muted/40 p-2.5 text-[11px]">
                            {(
                                [
                                    ["entity ID", result.saml.idp_entity_id],
                                    ["sign-in URL", result.saml.idp_sso_url],
                                    ["certificates", String(result.saml.idp_certs.length)],
                                    ["signed requests", result.saml.sign_requests ? "yes" : "no"],
                                ] as const
                            ).map(([k, v]) => (
                                <div key={k} className="grid grid-cols-[110px_minmax(0,1fr)] gap-2">
                                    <dt className="text-muted-foreground">{k}</dt>
                                    <dd className="break-all font-mono">{v ?? "—"}</dd>
                                </div>
                            ))}
                        </dl>
                    )}
                    {result.metadata && (
                        <dl className="space-y-1 rounded-md bg-muted/40 p-2.5 text-[11px]">
                            {Object.entries(result.metadata)
                                .filter(([, v]) => v !== undefined && v !== null && v !== "")
                                .map(([k, v]) => (
                                    <div key={k} className="grid grid-cols-[110px_minmax(0,1fr)] gap-2">
                                        <dt className="text-muted-foreground">{k.replace(/_/g, " ")}</dt>
                                        <dd className="break-all font-mono">{String(v)}</dd>
                                    </div>
                                ))}
                        </dl>
                    )}
                    <p className="text-[11px] text-muted-foreground">Tested {moment(result.tested_at).fromNow()}.</p>
                </div>
            )}
        </Panel>
    )
}
