"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FolderKey, Loader2, ShieldCheck, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/use-toast";
import { API } from "@/lib/api/handler";

const APPS = ["mail", "calendar", "files", "tasks", "workspace", "meet"] as const;
type AppName = (typeof APPS)[number];

const APP_LABELS: Record<AppName, string> = {
    mail: "Mail",
    calendar: "Calendar",
    files: "Files",
    tasks: "Tasks",
    workspace: "Workspace",
    meet: "Meet",
};

export default function DirectoryAndAppsPage() {
    const { toast } = useToast();
    const [originFilter, setOriginFilter] = useState<string>("all");
    const [users, setUsers] = useState<any[]>([]);
    const [loadingUsers, setLoadingUsers] = useState(true);
    const [savingUserId, setSavingUserId] = useState<string | null>(null);

    const [orgs, setOrgs] = useState<any[]>([]);
    const [selectedOrgId, setSelectedOrgId] = useState<string>("");
    const [orgApps, setOrgApps] = useState<Record<string, boolean>>({});
    const [loadingOrgApps, setLoadingOrgApps] = useState(false);

    const loadUsers = useCallback(async () => {
        setLoadingUsers(true);
        try {
            const { data } = await API.adminListDirectoryUsers(originFilter);
            setUsers(Array.isArray(data?.result) ? data.result : []);
        } catch (err: any) {
            toast({ title: "Failed to load directory", description: err?.message, variant: "destructive" });
        } finally {
            setLoadingUsers(false);
        }
    }, [originFilter, toast]);

    useEffect(() => {
        loadUsers();
    }, [loadUsers]);

    useEffect(() => {
        API.getOrganizations()
            .then((res: any) => {
                const list = Array.isArray(res?.data?.result) ? res.data.result : [];
                setOrgs(list);
                if (list.length > 0) setSelectedOrgId(String(list[0].id));
            })
            .catch(() => { });
    }, []);

    useEffect(() => {
        if (!selectedOrgId) return;
        setLoadingOrgApps(true);
        API.adminGetOrgApps(selectedOrgId)
            .then((res) => {
                setOrgApps(res.data?.result?.apps || {});
            })
            .catch(() => { })
            .finally(() => setLoadingOrgApps(false));
    }, [selectedOrgId]);

    const handleUserAppRole = async (userId: string, app: AppName, value: string) => {
        setSavingUserId(`${userId}:${app}`);
        try {
            const { data } = await API.adminUpdateDirectoryUserApps(userId, { [app]: value });
            if (!data?.success) throw new Error(data?.message || "Failed to update app permission");
            setUsers((prev) =>
                prev.map((u) => (u.id === userId ? { ...u, apps: data.result?.apps ?? u.apps } : u)),
            );
            toast({ title: `${APP_LABELS[app]} permission updated` });
        } catch (err: any) {
            toast({
                title: "Update failed",
                description: err?.response?.data?.message || err?.message,
                variant: "destructive",
            });
        } finally {
            setSavingUserId(null);
        }
    };

    const handleUserSecurityPolicy = async (
        userId: string,
        patch: { change_on_first_login?: boolean; passkey_enabled?: boolean; mfa_enforced?: boolean },
    ) => {
        setSavingUserId(`${userId}:security`);
        try {
            const { data } = await API.adminUpdateDirectoryUserSecurity(userId, patch);
            if (!data?.success) throw new Error(data?.message || "Failed to update security policy");
            setUsers((prev) =>
                prev.map((u) =>
                    u.id === userId ? { ...u, security_policy: data.result?.security_policy ?? u.security_policy } : u,
                ),
            );
            toast({ title: "Security policy updated" });
        } catch (err: any) {
            toast({
                title: "Update failed",
                description: err?.response?.data?.message || err?.message,
                variant: "destructive",
            });
        } finally {
            setSavingUserId(null);
        }
    };

    const handleToggleOrgApp = async (app: AppName, enabled: boolean) => {
        if (!selectedOrgId) return;
        try {
            const { data } = await API.adminUpdateOrgApps(selectedOrgId, { [app]: enabled });
            if (!data?.success) throw new Error(data?.message);
            setOrgApps(data.result?.apps || {});
            toast({ title: `${APP_LABELS[app]} ${enabled ? "enabled" : "disabled"} for organization` });
            loadUsers();
        } catch (err: any) {
            toast({
                title: "Update failed",
                description: err?.response?.data?.message || err?.message,
                variant: "destructive",
            });
        }
    };

    return (
        <div className="p-6 space-y-6 max-w-6xl mx-auto">
            <div>
                <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
                    <FolderKey className="size-6 text-primary" />
                    Directory &amp; App Permissions (Casbin AD)
                </h1>
                <p className="text-sm text-muted-foreground">
                    Manage internal users and external guest accounts, and toggle access to Mail, Calendar, Files, Tasks, Workspace, and Meet.
                </p>
            </div>

            <Tabs defaultValue="users">
                <TabsList>
                    <TabsTrigger value="users" className="gap-1.5">
                        <Users className="size-4" /> Users &amp; Guests
                    </TabsTrigger>
                    <TabsTrigger value="org-apps" className="gap-1.5">
                        <ShieldCheck className="size-4" /> Enterprise Apps (Org Policy)
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="users" className="space-y-4 pt-4">
                    <div className="flex items-center justify-between gap-4">
                        <Select value={originFilter} onValueChange={setOriginFilter}>
                            <SelectTrigger className="w-56">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Accounts</SelectItem>
                                <SelectItem value="internal">Internal Users</SelectItem>
                                <SelectItem value="external">External Accounts</SelectItem>
                                <SelectItem value="guest">Guests (Shared Mailbox)</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    {loadingUsers ? (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground py-8">
                            <Loader2 className="size-4 animate-spin" /> Loading directory...
                        </div>
                    ) : users.length === 0 ? (
                        <Card>
                            <CardContent className="py-8 text-sm text-muted-foreground text-center">
                                No accounts match this filter.
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="space-y-3">
                            {users.map((u) => (
                                <Card key={u.id}>
                                    <CardHeader className="pb-3">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <CardTitle className="text-base flex items-center gap-2">
                                                    <span>{u.name}</span>
                                                    <Badge variant={u.account_origin === "guest" ? "default" : "secondary"} className="text-[10px] uppercase">
                                                        {u.account_origin}
                                                    </Badge>
                                                    {u.org_name && (
                                                        <Badge variant="outline" className="text-[10px]">
                                                            {u.org_name}
                                                        </Badge>
                                                    )}
                                                    {u.shared_mailbox_count > 0 && (
                                                        <Badge variant="outline" className="text-[10px]">
                                                            {u.shared_mailbox_count} shared mailbox(es)
                                                        </Badge>
                                                    )}
                                                </CardTitle>
                                                <CardDescription>
                                                    {u.external_email ? `${u.external_email} (internal id: ${u.email})` : u.email}
                                                </CardDescription>
                                            </div>
                                        </div>
                                    </CardHeader>
                                    <CardContent>
                                        {!u.org_id ? (
                                            <p className="text-xs text-muted-foreground">
                                                Domain &quot;{u.domain_name}&quot; is not attached to an organization. Attach it to an org to enforce Casbin app permissions.
                                            </p>
                                        ) : (
                                            <div className="space-y-4">
                                                <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                                                    {APPS.map((app) => {
                                                        const grant = u.apps?.[app];
                                                        const roleVal = grant?.role || "none";
                                                        const disabledByOrg = grant && !grant.org_enabled;
                                                        return (
                                                            <div key={app} className="rounded-lg border p-2.5 space-y-1.5">
                                                                <div className="flex items-center justify-between">
                                                                    <span className="text-xs font-medium">{APP_LABELS[app]}</span>
                                                                    <span
                                                                        className={`size-2 rounded-full ${
                                                                            grant?.enabled ? "bg-emerald-500" : "bg-muted-foreground/30"
                                                                        }`}
                                                                    />
                                                                </div>
                                                                <Select
                                                                    value={roleVal}
                                                                    disabled={disabledByOrg || savingUserId === `${u.id}:${app}` || roleVal === "owner"}
                                                                    onValueChange={(val) => handleUserAppRole(u.id, app, val)}
                                                                >
                                                                    <SelectTrigger className="h-7 text-xs">
                                                                        <SelectValue />
                                                                    </SelectTrigger>
                                                                    <SelectContent>
                                                                        {roleVal === "owner" && <SelectItem value="owner">Owner</SelectItem>}
                                                                        <SelectItem value="member">Enabled (Member)</SelectItem>
                                                                        <SelectItem value="admin">Admin</SelectItem>
                                                                        <SelectItem value="none">Disabled</SelectItem>
                                                                    </SelectContent>
                                                                </Select>
                                                            </div>
                                                        );
                                                    })}
                                                </div>

                                                <div className="grid gap-3 sm:grid-cols-3 pt-2 border-t">
                                                    <div className="flex items-center justify-between rounded-lg border p-2.5">
                                                        <div>
                                                            <div className="text-xs font-medium">Force Password Change</div>
                                                            <div className="text-[11px] text-muted-foreground">Require change on next login</div>
                                                        </div>
                                                        <Switch
                                                            checked={Boolean(u.security_policy?.change_on_first_login)}
                                                            disabled={savingUserId === `${u.id}:security`}
                                                            onCheckedChange={(checked) =>
                                                                handleUserSecurityPolicy(u.id, { change_on_first_login: checked })
                                                            }
                                                        />
                                                    </div>
                                                    <div className="flex items-center justify-between rounded-lg border p-2.5">
                                                        <div>
                                                            <div className="text-xs font-medium">Passkey Sign-In</div>
                                                            <div className="text-[11px] text-muted-foreground">Enabled by default</div>
                                                        </div>
                                                        <Switch
                                                            checked={u.security_policy?.passkey_enabled !== false}
                                                            disabled={savingUserId === `${u.id}:security`}
                                                            onCheckedChange={(checked) =>
                                                                handleUserSecurityPolicy(u.id, { passkey_enabled: checked })
                                                            }
                                                        />
                                                    </div>
                                                    <div className="flex items-center justify-between rounded-lg border p-2.5">
                                                        <div>
                                                            <div className="text-xs font-medium">Enforce MFA (TOTP)</div>
                                                            <div className="text-[11px] text-muted-foreground">
                                                                {u.security_policy?.totp_enabled ? "User enrolled" : "Not enrolled yet"}
                                                            </div>
                                                        </div>
                                                        <Switch
                                                            checked={Boolean(u.security_policy?.mfa_enforced)}
                                                            disabled={savingUserId === `${u.id}:security`}
                                                            onCheckedChange={(checked) =>
                                                                handleUserSecurityPolicy(u.id, { mfa_enforced: checked })
                                                            }
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    )}
                </TabsContent>

                <TabsContent value="org-apps" className="space-y-4 pt-4">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Organization-Wide App Switches</CardTitle>
                            <CardDescription>
                                Disable an app here to turn it off for everyone in the organization.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {orgs.length > 0 ? (
                                <Select value={selectedOrgId} onValueChange={setSelectedOrgId}>
                                    <SelectTrigger className="w-64">
                                        <SelectValue placeholder="Select organization" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {orgs.map((o) => (
                                            <SelectItem key={o.id} value={String(o.id)}>
                                                {o.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            ) : (
                                <p className="text-sm text-muted-foreground">No organizations found.</p>
                            )}

                            {selectedOrgId && !loadingOrgApps && (
                                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                    {APPS.map((app) => (
                                        <div key={app} className="flex items-center justify-between rounded-lg border p-3">
                                            <div>
                                                <div className="text-sm font-medium">{APP_LABELS[app]}</div>
                                                <div className="text-xs text-muted-foreground">
                                                    {orgApps[app] !== false ? "Available to org members" : "Disabled org-wide"}
                                                </div>
                                            </div>
                                            <Switch
                                                checked={orgApps[app] !== false}
                                                onCheckedChange={(checked) => handleToggleOrgApp(app, checked)}
                                            />
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}
