"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Activity, Bot, Check, Copy, KeyRound, Loader2, Lock, Plug, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { Checkbox } from "@/components/ui/checkbox";
import {
    DEFAULT_MAIL_PERMISSIONS,
    McpApi,
    type McpActivityItem,
    type McpApiKey,
    type McpConnection,
    type McpPermission,
    type McpScope,
    errorMessage,
    type McpActivityPage,
    type McpInfo,
} from "@/lib/api/mcp";
import { cacheKey, getCached, setCached, updateCached } from "@/lib/cache";
import { useAppSelector } from "@/store/hooks";
import { useFeatureAccess } from "@/hooks/use-feature-access";

// Server info, connected apps and the latest activity show at once from the shared cache (per account) and are
// refreshed from the API. API keys are never cached: their list always comes from the API.
const MCP_NS = { info: "settings:mcp-info", connections: "settings:mcp-connections", activity: "settings:mcp-activity" } as const;

/** Used until /mcp/info answers (or when it lists no servers). */
const DEFAULT_SERVERS: { scope: string; url: string }[] = [
    { scope: "mail", url: "https://api.airsend.in/mcp" },
    { scope: "calendar", url: "https://calender.airsend.in/mcp" },
];
const SCOPE_NAMES: Record<string, string> = { mail: "Mail", calendar: "Calendar", api: "AirSend account" };
/** Airsend API scopes a "Sign in with AirSend" grant (scope "api") holds, as apiv2's apiScopes.ts names them. */
const API_SCOPE_LABELS: Record<string, string> = { "meet.rooms": "AirSend Meet meetings", "mail.send": "Send mail over SMTP" };
const scopeName = (scope: string) => SCOPE_NAMES[scope] ?? scope;
const OUTCOME_LABELS: Record<McpActivityItem["outcome"], string> = { ok: "ok", denied: "denied", error: "error", rate_limited: "rate limited" };
const EXPIRY_OPTIONS = [
    { label: "Never", days: 0 },
    { label: "30 days", days: 30 },
    { label: "90 days", days: 90 },
    { label: "1 year", days: 365 },
];

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString() : "never");
const at = (iso: string) => new Date(iso).toLocaleString();

/** Copy button that shows a check while `what` is the value just copied. */
const CopyButton = ({ text, what, copied, onCopy }: {
    text: string;
    what: string;
    copied: string | null;
    onCopy: (text: string, what: string) => void;
}) => (
    <Button type="button" size="icon" variant="outline" onClick={() => onCopy(text, what)} aria-label="Copy">
        {copied === what ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
    </Button>
);

/**
 * Settings → AI connectors: connect Claude, ChatGPT and other MCP clients to Airsend Mail and Calendar.
 * Apps with a connector screen sign in with OAuth (listed under Connected apps); everything else
 * uses a personal API key sent as Authorization: Bearer.
 */
export default function AiConnectors({ email: _email }: { email: string }) {
    const { toast } = useToast();
    const [servers, setServers] = useState(DEFAULT_SERVERS);
    const [mailPermissions, setMailPermissions] = useState<McpPermission[]>(DEFAULT_MAIL_PERMISSIONS);
    const [scope, setScope] = useState<McpScope>("mail");
    // New mail keys start read-only (each permission's default)
    const [permissions, setPermissions] = useState<Set<string>>(
        new Set(DEFAULT_MAIL_PERMISSIONS.filter((p) => p.default).map((p) => p.id)),
    );
    const [activity, setActivity] = useState<McpActivityItem[]>([]);
    const [activityNext, setActivityNext] = useState<string | null>(null);
    const [retentionDays, setRetentionDays] = useState<number | null>(null);
    const [loadingActivity, setLoadingActivity] = useState(false);
    const [keys, setKeys] = useState<McpApiKey[]>([]);
    const [connections, setConnections] = useState<McpConnection[]>([]);
    const [loading, setLoading] = useState(true);
    const [keysLoaded, setKeysLoaded] = useState(false);
    const answered = useRef(false);
    const activityAnswered = useRef(false);
    const cacheScope = useAppSelector((s) => s.accounts?.currAccount?.email)?.trim().toLowerCase();
    const mcpKey = useCallback((ns: string) => (cacheScope ? cacheKey(cacheScope, ns) : null), [cacheScope]);

    /**
     * Set when the account may not use some MCP servers (its organization turned mail or MCP off, a guest): the reason,
     * and the scopes the API refuses new keys and connections for (the mail server). Calendar keys, revoking and the
     * activity stay usable, as the API allows them.
     */
    const [blocked, setBlocked] = useState<{ reason: string; scopes: Set<string> } | null>(null);
    const applyInfo = useCallback((info: McpInfo | null | undefined) => {
        const access = info?.access;
        setBlocked(
            access && !access.allowed
                ? {
                    reason: access.reason || "AI connectors are turned off for this account",
                    scopes: new Set(access.scopes?.length ? access.scopes : ["mail"]),
                }
                : null,
        );
        const listed = info?.servers ?? [];
        if (listed.length > 0) setServers(listed);
        if (info?.mail_permissions?.length) setMailPermissions(info.mail_permissions);
    }, []);
    const applyActivity = useCallback((page: McpActivityPage | null | undefined) => {
        setActivity(page?.items ?? []);
        setActivityNext(page?.next_before ?? null);
        setRetentionDays(page?.retention_days ?? null);
    }, []);

    // The stored copy first: the page shows without waiting (keys say "Loading" until the API answers)
    useEffect(() => {
        const infoKey = mcpKey(MCP_NS.info);
        const connKey = mcpKey(MCP_NS.connections);
        const activityKey = mcpKey(MCP_NS.activity);
        if (!infoKey || !connKey || !activityKey) return;
        let alive = true;
        void Promise.all([
            getCached<McpInfo>(infoKey),
            getCached<McpConnection[]>(connKey),
            getCached<McpActivityPage>(activityKey),
        ]).then(([info, conns, page]) => {
            // The API's answer, if it came first, wins
            if (!alive || answered.current || !info || !conns) return;
            applyInfo(info);
            setConnections(conns);
            if (page && !activityAnswered.current) applyActivity(page);
            setLoading(false);
        });
        return () => {
            alive = false;
        };
    }, [mcpKey, applyInfo, applyActivity]);
    const [name, setName] = useState("");
    const [expiryDays, setExpiryDays] = useState(0);
    const [creating, setCreating] = useState(false);
    const [newKey, setNewKey] = useState<{ key: string; scope: string } | null>(null);
    const [copied, setCopied] = useState<string | null>(null);

    const load = useCallback(async () => {
        try {
            const [info, keyRes, connRes] = await Promise.all([McpApi.info(), McpApi.listKeys(), McpApi.listConnections()]);
            applyInfo(info.data.result);
            setKeys(keyRes.data.result ?? []);
            setKeysLoaded(true);
            answered.current = true;
            setConnections(connRes.data.result ?? []);
            const infoKey = mcpKey(MCP_NS.info);
            const connKey = mcpKey(MCP_NS.connections);
            if (infoKey && info.data.result) void setCached(infoKey, info.data.result).catch(() => undefined);
            if (connKey) void setCached(connKey, connRes.data.result ?? []).catch(() => undefined);
        } catch (err) {
            toast({ title: "Could not load AI connectors", description: errorMessage(err), variant: "destructive" });
        } finally {
            setLoading(false);
        }
    }, [toast, applyInfo, mcpKey]);

    useEffect(() => {
        load();
    }, [load]);

    const loadActivity = useCallback(async (before?: string) => {
        setLoadingActivity(true);
        try {
            const { data } = await McpApi.activity(before);
            const page = data.result;
            if (before) {
                setActivity((list) => [...list, ...(page?.items ?? [])]);
                setActivityNext(page?.next_before ?? null);
                setRetentionDays(page?.retention_days ?? null);
            } else {
                // Only the newest page is stored; older pages are loaded on demand
                activityAnswered.current = true;
                applyActivity(page);
                const activityKey = mcpKey(MCP_NS.activity);
                if (activityKey && page) void setCached(activityKey, page).catch(() => undefined);
            }
        } catch (err) {
            toast({ title: "Could not load the activity", description: errorMessage(err), variant: "destructive" });
        } finally {
            setLoadingActivity(false);
        }
    }, [toast, applyActivity, mcpKey]);

    useEffect(() => {
        loadActivity();
    }, [loadActivity]);

    const isBlocked = (s: string) => !!blocked?.scopes.has(s);
    const scopeBlocked = isBlocked(scope);
    // An organization member (or guest) whose organization turned a server off isn't offered it at all (its URL, new
    // keys for it); keys and apps they already have stay listed, to revoke. Owners and admins see it marked instead.
    const { isRestrictedSettings } = useFeatureAccess();
    const hideBlocked = isRestrictedSettings && !!blocked;
    const offeredServers = hideBlocked ? servers.filter((s) => !isBlocked(s.scope)) : servers;
    // A refused scope can't be picked for a new key: move to one the API allows
    useEffect(() => {
        if (!blocked?.scopes.has(scope)) return;
        const open = (["mail", "calendar"] as McpScope[]).find((s) => !blocked.scopes.has(s));
        if (open) setScope(open);
    }, [blocked, scope]);

    const serverUrl = (s: string) => servers.find((x) => x.scope === s)?.url ?? "";
    const permissionLabel = (id: string) => mailPermissions.find((p) => p.id === id)?.label ?? id;
    const describeAccess = (s: string, perms?: string[]) => {
        if (s === "mail") return perms?.length ? perms.map(permissionLabel).join(", ") : permissionLabel("mail.read");
        if (s === "api") return perms?.length ? perms.map((p) => API_SCOPE_LABELS[p] ?? p).join(", ") : "no permissions";
        return "full calendar access";
    };
    const credentialName = (item: McpActivityItem) =>
        item.client_name ||
        keys.find((k) => k.id === item.credential_id)?.name ||
        connections.find((c) => c.id === item.credential_id)?.client_name ||
        item.credential_kind.replace("_", " ");
    const togglePermission = (id: string, on: boolean) =>
        setPermissions((prev) => {
            const next = new Set(prev);
            if (on) next.add(id);
            else next.delete(id);
            return next;
        });

    const copy = async (text: string, what: string) => {
        await navigator.clipboard.writeText(text);
        setCopied(what);
        setTimeout(() => setCopied(null), 1500);
    };

    const createKey = async () => {
        if (!name.trim() || isBlocked(scope)) return;
        setCreating(true);
        try {
            const res = await McpApi.createKey({
                name: name.trim(),
                scope,
                expires_in_days: expiryDays || undefined,
                ...(scope === "mail" ? { permissions: [...permissions] } : {}),
            });
            setNewKey({ key: res.data.result.key, scope });
            setName("");
            await load();
        } catch (err) {
            toast({ title: "Could not create the key", description: errorMessage(err), variant: "destructive" });
        } finally {
            setCreating(false);
        }
    };

    const revokeKey = async (key: McpApiKey) => {
        if (!confirm(`Revoke "${key.name}"? Apps using it stop working within a minute.`)) return;
        try {
            await McpApi.revokeKey(key.id);
            setKeys((ks) => ks.filter((k) => k.id !== key.id));
        } catch (err) {
            toast({ title: "Could not revoke the key", description: errorMessage(err), variant: "destructive" });
        }
    };

    const removeConnection = async (c: McpConnection) => {
        if (!confirm(`Remove ${c.client_name}'s access? It must be connected again to use your ${scopeName(c.scope).toLowerCase()}.`)) return;
        try {
            await McpApi.revokeConnection(c.id);
            setConnections((cs) => cs.filter((x) => x.id !== c.id));
            const connKey = mcpKey(MCP_NS.connections);
            if (connKey) void updateCached<McpConnection[]>(connKey, (cs) => cs?.filter((x) => x.id !== c.id)).catch(() => undefined);
        } catch (err) {
            toast({ title: "Could not remove access", description: errorMessage(err), variant: "destructive" });
        }
    };

    if (loading) {
        return (
            <div className="flex justify-center p-10">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-6">
            {hideBlocked ? (
                <p className="text-xs text-muted-foreground">{blocked!.reason}.</p>
            ) : blocked && (
                // The API refuses new keys and connections for these scopes; the page shows why and doesn't offer them
                <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-muted-foreground">
                    <Lock className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span>
                        {blocked.reason}. {[...blocked.scopes].map(scopeName).join(" and ")} keys and connected apps
                        don&apos;t work until it is turned back on; you can still revoke them
                        {blocked.scopes.has("calendar") ? "" : ", and calendar keys keep working"}.
                    </span>
                </div>
            )}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><Bot className="h-5 w-5" /> Connect an AI app</CardTitle>
                    <CardDescription>
                        Let Claude, ChatGPT and other AI apps (MCP clients) work with your Airsend Mail and Calendar.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4 text-sm">
                    {offeredServers.map((s) => (
                        <div key={s.scope} className="flex flex-col gap-2">
                            <Label className="flex items-center gap-2">
                                {scopeName(s.scope)} server URL
                                {isBlocked(s.scope) && <Badge variant="secondary" className="text-[10px]">turned off</Badge>}
                            </Label>
                            <div className="flex gap-2">
                                <Input readOnly value={s.url} className="font-mono text-xs" />
                                <CopyButton text={s.url} what={`server-${s.scope}`} copied={copied} onCopy={copy} />
                            </div>
                        </div>
                    ))}
                    <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                        <li><span className="font-medium text-foreground">Claude, ChatGPT and other apps with connectors:</span> add a custom connector with this URL. The app opens Airsend so you can sign in and allow access; it stays connected.</li>
                        <li><span className="font-medium text-foreground">Claude Code, Cursor, scripts:</span> create an API key below and send it as <code className="rounded bg-muted px-1">Authorization: Bearer &lt;key&gt;</code>.</li>
                    </ul>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><Plug className="h-5 w-5" /> Connected apps</CardTitle>
                    <CardDescription>Apps you allowed through sign-in. Removing one signs it out at once (within an hour for requests already in flight).</CardDescription>
                </CardHeader>
                <CardContent>
                    {connections.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No apps connected yet.</p>
                    ) : (
                        <ul className="divide-y">
                            {connections.map((c) => (
                                <li key={c.id} className="flex items-center justify-between gap-4 py-3">
                                    <div className="min-w-0">
                                        <div className="truncate font-medium">{c.client_name}</div>
                                        <div className="text-xs text-muted-foreground">
                                            {scopeName(c.scope)} ({describeAccess(c.scope, c.permissions)}) · connected {when(c.created_at)} · last used {when(c.last_used_at)}
                                        </div>
                                    </div>
                                    <Button variant="outline" size="sm" onClick={() => removeConnection(c)}>
                                        <Trash2 className="mr-1 h-4 w-4" /> Remove
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    )}
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5" /> API keys</CardTitle>
                    <CardDescription>For apps that take a header instead of signing in. A key acts as you within what it allows: keep it secret.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                    {newKey && (
                        <div className="flex flex-col gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
                            <div className="text-sm font-medium">Copy your new key now. It is not shown again.</div>
                            <div className="flex gap-2">
                                <Input readOnly value={newKey.key} className="font-mono text-xs" />
                                <CopyButton text={newKey.key} what="key" copied={copied} onCopy={copy} />
                            </div>
                            <code className="break-all rounded bg-muted p-2 text-xs">
                                claude mcp add --transport http airsend-{newKey.scope} {serverUrl(newKey.scope)} --header &quot;Authorization: Bearer {newKey.key}&quot;
                            </code>
                            <Button variant="ghost" size="sm" className="self-end" onClick={() => setNewKey(null)}>Done</Button>
                        </div>
                    )}

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                        <div className="flex flex-1 flex-col gap-2">
                            <Label htmlFor="mcp-key-name">Name</Label>
                            <Input id="mcp-key-name" placeholder="e.g. Claude Code on laptop" maxLength={60} value={name}
                                onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && createKey()} />
                        </div>
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="mcp-key-scope">For</Label>
                            <select id="mcp-key-scope" className="h-9 rounded-md border bg-background px-2 text-sm"
                                value={scope} onChange={(e) => setScope(e.target.value as McpScope)}>
                                {(["mail", "calendar"] as McpScope[]).filter((s) => !(hideBlocked && isBlocked(s))).map((s) => (
                                    <option key={s} value={s} disabled={isBlocked(s)}>{scopeName(s)}{isBlocked(s) ? " (turned off)" : ""}</option>
                                ))}
                            </select>
                        </div>
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="mcp-key-expiry">Expires</Label>
                            <select id="mcp-key-expiry" className="h-9 rounded-md border bg-background px-2 text-sm"
                                value={expiryDays} onChange={(e) => setExpiryDays(Number(e.target.value))}>
                                {EXPIRY_OPTIONS.map((o) => <option key={o.days} value={o.days}>{o.label}</option>)}
                            </select>
                        </div>
                        <Button onClick={createKey} disabled={creating || scopeBlocked || !name.trim() || (scope === "mail" && permissions.size === 0)}>
                            {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Create key
                        </Button>
                    </div>

                    {scope === "mail" ? (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {mailPermissions.map((p) => (
                                <div key={p.id} className="flex items-start gap-2">
                                    <Checkbox id={`mcp-perm-${p.id}`} className="mt-0.5" checked={permissions.has(p.id)} disabled={scopeBlocked}
                                        onCheckedChange={(v) => togglePermission(p.id, v === true)} />
                                    <label htmlFor={`mcp-perm-${p.id}`} className="cursor-pointer text-sm leading-snug">
                                        {p.label}
                                        {p.description && <span className="block text-xs text-muted-foreground">{p.description}</span>}
                                    </label>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-xs text-muted-foreground">Calendar keys have full access to your calendars.</p>
                    )}

                    {!keysLoaded ? (
                        <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading keys…</p>
                    ) : keys.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No API keys.</p>
                    ) : (
                        <ul className="divide-y">
                            {keys.map((k) => (
                                <li key={k.id} className="flex items-center justify-between gap-4 py-3">
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="truncate font-medium">{k.name}</span>
                                            {k.expired && <Badge variant="destructive">expired</Badge>}
                                        </div>
                                        <div className="text-xs text-muted-foreground">
                                            <span className="font-mono">{k.key_prefix}…</span> · {scopeName(k.scope)} ({describeAccess(k.scope, k.permissions)}) · created {when(k.created_at)} · last used {when(k.last_used_at)} · expires {when(k.expires_at)}
                                        </div>
                                    </div>
                                    <Button variant="outline" size="sm" onClick={() => revokeKey(k)}>
                                        <Trash2 className="mr-1 h-4 w-4" /> Revoke
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    )}
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><Activity className="h-5 w-5" /> Activity</CardTitle>
                    <CardDescription>
                        What AI apps did with your account, newest first{retentionDays ? ` (kept for ${retentionDays} days)` : ""}. No message content is recorded.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                    {activity.length === 0 ? (
                        <p className="text-sm text-muted-foreground">{loadingActivity ? "Loading…" : "No activity yet."}</p>
                    ) : (
                        <ul className="divide-y">
                            {activity.map((a) => (
                                <li key={a.id} className="flex items-center justify-between gap-4 py-2 text-sm">
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono text-xs">{a.tool}</span>
                                            <Badge variant={a.outcome === "ok" ? "secondary" : "destructive"} className="text-[10px]">{OUTCOME_LABELS[a.outcome] ?? a.outcome}</Badge>
                                        </div>
                                        <div className="truncate text-xs text-muted-foreground">
                                            {credentialName(a)} · {at(a.created_at)}
                                            {a.message_ids?.length ? ` · ${a.message_ids.length} message${a.message_ids.length === 1 ? "" : "s"}` : ""}
                                            {a.recipients_count ? ` · ${a.recipients_count} recipient${a.recipients_count === 1 ? "" : "s"}` : ""}
                                            {a.ip ? ` · ${a.ip}` : ""}
                                        </div>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                    {activityNext && (
                        <Button variant="outline" size="sm" className="self-start" disabled={loadingActivity} onClick={() => loadActivity(activityNext)}>
                            {loadingActivity && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Load older
                        </Button>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
