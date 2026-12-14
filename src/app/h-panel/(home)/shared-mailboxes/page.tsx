"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Inbox, Plus, Trash2, Users, Loader2, MailPlus, FolderCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/components/ui/use-toast";
import { API } from "@/lib/api/handler";

type ShareRole = "read" | "manage" | "send_as";
type ScopeType = "mailbox" | "folders";

export default function SharedMailboxesAdminPage() {
    const { toast } = useToast();

    const [domains, setDomains] = useState<any[]>([]);
    const [selectedDomainId, setSelectedDomainId] = useState<string>("");
    const [sharedMailboxes, setSharedMailboxes] = useState<any[]>([]);
    const [domainAccounts, setDomainAccounts] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    // Create shared mailbox form
    const [localPart, setLocalPart] = useState("");
    const [displayName, setDisplayName] = useState("");
    const [creating, setCreating] = useState(false);

    // Selected mailbox for member sharing
    const [activeMailboxEmail, setActiveMailboxEmail] = useState<string>("");
    const [folders, setFolders] = useState<any[]>([]);
    const [shares, setShares] = useState<any[]>([]);
    const [invitations, setInvitations] = useState<any[]>([]);
    const [sharesLoading, setSharesLoading] = useState(false);

    // Add member / invite form
    const [inviteeEmail, setInviteeEmail] = useState("");
    const [inviteeName, setInviteeName] = useState("");
    const [role, setRole] = useState<ShareRole>("send_as");
    const [scopeType, setScopeType] = useState<ScopeType>("mailbox");
    const [selectedFolderIds, setSelectedFolderIds] = useState<number[]>([]);
    const [submittingShare, setSubmittingShare] = useState(false);

    const selectedDomain = domains.find((d) => String(d.id) === String(selectedDomainId));

    const loadInitial = useCallback(async () => {
        setLoading(true);
        try {
            const [domRes, smRes] = await Promise.all([
                API.handleGetAllDomains(),
                API.adminListSharedMailboxes(),
            ]);
            const domList = Array.isArray(domRes.data?.result) ? domRes.data.result : [];
            setDomains(domList);
            if (domList.length > 0 && !selectedDomainId) {
                setSelectedDomainId(String(domList[0].id));
            }
            const smList = Array.isArray(smRes.data?.result) ? smRes.data.result : [];
            setSharedMailboxes(smList);
            if (smList.length > 0 && !activeMailboxEmail) {
                setActiveMailboxEmail(smList[0].email);
            }
        } catch (err: any) {
            toast({ title: "Failed to load", description: err?.message, variant: "destructive" });
        } finally {
            setLoading(false);
        }
    }, [selectedDomainId, activeMailboxEmail, toast]);

    useEffect(() => {
        loadInitial();
    }, [loadInitial]);

    useEffect(() => {
        if (!selectedDomain?.domain_name) return;
        API.handleGetAllAccounts(selectedDomain.domain_name)
            .then((res) => {
                setDomainAccounts(Array.isArray(res.data?.result) ? res.data.result : []);
            })
            .catch(() => setDomainAccounts([]));
    }, [selectedDomain?.domain_name]);

    const loadSharesFor = useCallback(async (email: string) => {
        if (!email) return;
        setSharesLoading(true);
        try {
            const [shRes, flRes] = await Promise.all([
                API.adminListMailboxShares(email),
                API.adminGetMailboxFolders(email),
            ]);
            if (shRes.data?.success && shRes.data.result) {
                setShares(shRes.data.result.shares || []);
                setInvitations(shRes.data.result.invitations || []);
            }
            setFolders(Array.isArray(flRes.data?.result) ? flRes.data.result : []);
        } catch {
            setShares([]);
            setInvitations([]);
            setFolders([]);
        } finally {
            setSharesLoading(false);
        }
    }, []);

    useEffect(() => {
        if (activeMailboxEmail) loadSharesFor(activeMailboxEmail);
    }, [activeMailboxEmail, loadSharesFor]);

    const handleCreateSharedMailbox = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedDomain?.domain_name || !localPart.trim()) return;
        const email = localPart.includes("@")
            ? localPart.trim().toLowerCase()
            : `${localPart.trim().toLowerCase()}@${selectedDomain.domain_name}`;

        setCreating(true);
        try {
            const { data } = await API.adminCreateSharedMailbox({
                email,
                name: displayName.trim() || localPart.trim(),
                domain_id: selectedDomain.id,
            });
            if (!data?.success) throw new Error(data?.message || "Failed to create shared mailbox");
            toast({ title: "Shared mailbox created", description: email });
            setLocalPart("");
            setDisplayName("");
            setActiveMailboxEmail(email);
            await loadInitial();
        } catch (err: any) {
            toast({
                title: "Error",
                description: err?.response?.data?.message || err?.message,
                variant: "destructive",
            });
        } finally {
            setCreating(false);
        }
    };

    const handleDeleteSharedMailbox = async (email: string) => {
        try {
            const { data } = await API.adminDeleteSharedMailbox(email);
            if (!data?.success) throw new Error(data?.message);
            toast({ title: "Shared mailbox deleted", description: email });
            if (activeMailboxEmail === email) setActiveMailboxEmail("");
            await loadInitial();
        } catch (err: any) {
            toast({ title: "Error", description: err?.response?.data?.message || err?.message, variant: "destructive" });
        }
    };

    const handleAddShare = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeMailboxEmail || !inviteeEmail.trim()) return;
        if (scopeType === "folders" && selectedFolderIds.length === 0) {
            toast({ title: "Select folders", description: "Choose at least one folder.", variant: "destructive" });
            return;
        }
        setSubmittingShare(true);
        try {
            const { data } = await API.adminAddMailboxShare(activeMailboxEmail, {
                invitee_email: inviteeEmail.trim(),
                invitee_name: inviteeName.trim() || undefined,
                role,
                scope_type: scopeType,
                folder_ids: scopeType === "folders" ? selectedFolderIds : null,
            });
            if (!data?.success) throw new Error(data?.message || "Failed to add member");
            toast({
                title: data.result?.mode === "invited" ? "Guest invitation sent" : "Member access granted",
                description: inviteeEmail.trim(),
            });
            setInviteeEmail("");
            setInviteeName("");
            setSelectedFolderIds([]);
            await loadSharesFor(activeMailboxEmail);
            await loadInitial();
        } catch (err: any) {
            toast({ title: "Error", description: err?.response?.data?.message || err?.message, variant: "destructive" });
        } finally {
            setSubmittingShare(false);
        }
    };

    const toggleFolder = (id: number) => {
        setSelectedFolderIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

    return (
        <div className="p-6 space-y-6 max-w-6xl mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
                        <Inbox className="size-6 text-primary" />
                        Exchange Shared Mailboxes
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Create shared mailboxes (no direct login) or delegate existing mailboxes/folders to domain users and external guests.
                    </p>
                </div>
                {domains.length > 0 && (
                    <Select value={selectedDomainId} onValueChange={setSelectedDomainId}>
                        <SelectTrigger className="w-60">
                            <SelectValue placeholder="Select domain" />
                        </SelectTrigger>
                        <SelectContent>
                            {domains.map((d) => (
                                <SelectItem key={d.id} value={String(d.id)}>
                                    {d.domain_name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                )}
            </div>

            {/* Create Shared Mailbox */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                        <Plus className="size-4" /> Create Dedicated Shared Mailbox
                    </CardTitle>
                    <CardDescription>
                        Shared mailboxes have no standalone password login and appear in members&apos; Shared Mailboxes sidebar.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleCreateSharedMailbox} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] items-end">
                        <div className="space-y-1.5">
                            <Label>Address</Label>
                            <div className="flex items-center">
                                <Input
                                    value={localPart}
                                    onChange={(e) => setLocalPart(e.target.value)}
                                    placeholder="support"
                                    required
                                />
                                {selectedDomain && (
                                    <span className="ml-2 text-xs text-muted-foreground whitespace-nowrap">
                                        @{selectedDomain.domain_name}
                                    </span>
                                )}
                            </div>
                        </div>
                        <div className="space-y-1.5">
                            <Label>Display Name</Label>
                            <Input
                                value={displayName}
                                onChange={(e) => setDisplayName(e.target.value)}
                                placeholder="Customer Support"
                                required
                            />
                        </div>
                        <Button type="submit" disabled={creating || !selectedDomainId}>
                            {creating ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
                            Create Shared Mailbox
                        </Button>
                    </form>
                </CardContent>
            </Card>

            <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
                {/* Left: Shared + Delegable Mailboxes */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Mailboxes</CardTitle>
                        <CardDescription>Select a shared or user mailbox to manage delegation.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {loading ? (
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <Loader2 className="size-4 animate-spin" /> Loading...
                            </div>
                        ) : (
                            <>
                                <div className="space-y-1.5">
                                    <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                        Dedicated Shared ({sharedMailboxes.length})
                                    </div>
                                    {sharedMailboxes.map((m) => (
                                        <div
                                            key={m.email}
                                            className={`flex items-center justify-between rounded-lg border p-2.5 cursor-pointer transition-colors ${
                                                activeMailboxEmail === m.email ? "bg-accent border-primary/40" : "hover:bg-muted/40"
                                            }`}
                                            onClick={() => setActiveMailboxEmail(m.email)}
                                        >
                                            <div className="min-w-0">
                                                <div className="text-sm font-medium truncate">{m.name}</div>
                                                <div className="text-xs text-muted-foreground truncate">{m.email}</div>
                                                <div className="text-[11px] text-muted-foreground mt-0.5">
                                                    {m.member_count} member(s) · {m.pending_invites} invite(s)
                                                </div>
                                            </div>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-7 w-7 text-destructive shrink-0"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleDeleteSharedMailbox(m.email);
                                                }}
                                            >
                                                <Trash2 className="size-3.5" />
                                            </Button>
                                        </div>
                                    ))}
                                </div>

                                {domainAccounts.length > 0 && (
                                    <div className="space-y-1.5 pt-2 border-t">
                                        <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                            User Mailboxes (Delegate / Folder Share)
                                        </div>
                                        {domainAccounts.slice(0, 25).map((acc) => (
                                            <button
                                                type="button"
                                                key={acc.email}
                                                onClick={() => setActiveMailboxEmail(acc.email)}
                                                className={`w-full text-left rounded-lg border p-2 transition-colors ${
                                                    activeMailboxEmail === acc.email ? "bg-accent border-primary/40" : "hover:bg-muted/40"
                                                }`}
                                            >
                                                <div className="text-xs font-medium truncate">{acc.name || acc.email}</div>
                                                <div className="text-[11px] text-muted-foreground truncate">{acc.email}</div>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}
                    </CardContent>
                </Card>

                {/* Right: Member & Folder Sharing */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base flex items-center gap-2">
                            <Users className="size-4 text-primary" />
                            {activeMailboxEmail ? `Permissions for ${activeMailboxEmail}` : "Select a mailbox"}
                        </CardTitle>
                        <CardDescription>
                            Grant Read, Manage, or Send As access to same-domain members or invite external users (guests).
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        {activeMailboxEmail && (
                            <>
                                <form onSubmit={handleAddShare} className="space-y-3 rounded-lg border p-4 bg-muted/20">
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <div className="space-y-1">
                                            <Label>Member or Guest Email</Label>
                                            <Input
                                                type="email"
                                                required
                                                value={inviteeEmail}
                                                onChange={(e) => setInviteeEmail(e.target.value)}
                                                placeholder="alice@company.com or partner@gmail.com"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label>Display Name (for guests)</Label>
                                            <Input
                                                value={inviteeName}
                                                onChange={(e) => setInviteeName(e.target.value)}
                                                placeholder="Partner Name"
                                            />
                                        </div>
                                    </div>

                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <div className="space-y-1">
                                            <Label>Role</Label>
                                            <Select value={role} onValueChange={(v) => setRole(v as ShareRole)}>
                                                <SelectTrigger><SelectValue /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="read">Read Only</SelectItem>
                                                    <SelectItem value="manage">Read & Manage</SelectItem>
                                                    <SelectItem value="send_as">Send As</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-1">
                                            <Label>Scope</Label>
                                            <Select value={scopeType} onValueChange={(v) => setScopeType(v as ScopeType)}>
                                                <SelectTrigger><SelectValue /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="mailbox">Entire Mailbox</SelectItem>
                                                    <SelectItem value="folders">Specific Folders</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>

                                    {scopeType === "folders" && (
                                        <div className="rounded border bg-background p-3 space-y-2">
                                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                                <FolderCheck className="size-3.5" /> Select Folders
                                            </div>
                                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                                {folders.map((f) => (
                                                    <label key={f.id} className="flex items-center gap-2 text-xs cursor-pointer">
                                                        <Checkbox
                                                            checked={selectedFolderIds.includes(Number(f.id))}
                                                            onCheckedChange={() => toggleFolder(Number(f.id))}
                                                        />
                                                        <span className="truncate">{f.title || f.path}</span>
                                                    </label>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    <Button type="submit" disabled={submittingShare} className="gap-2">
                                        {submittingShare ? <Loader2 className="size-4 animate-spin" /> : <MailPlus className="size-4" />}
                                        Grant Access / Send Guest Invite
                                    </Button>
                                </form>

                                {sharesLoading ? (
                                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                        <Loader2 className="size-4 animate-spin" /> Loading members...
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        {shares.map((s) => (
                                            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-medium text-sm">{s.member_name}</span>
                                                        <Badge variant="outline" className="text-[10px]">
                                                            {s.account_origin === "guest" ? "Guest" : "Internal"}
                                                        </Badge>
                                                        <Badge variant="secondary" className="text-[10px]">
                                                            {s.scope_type === "folders" ? `${s.folder_ids?.length || 0} folder(s)` : "Full Mailbox"}
                                                        </Badge>
                                                    </div>
                                                    <div className="text-xs text-muted-foreground">{s.external_email || s.member_email}</div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Select
                                                        value={s.role}
                                                        onValueChange={async (v) => {
                                                            await API.adminUpdateMailboxShare(s.id, { role: v });
                                                            loadSharesFor(activeMailboxEmail);
                                                        }}
                                                    >
                                                        <SelectTrigger className="h-8 w-36 text-xs"><SelectValue /></SelectTrigger>
                                                        <SelectContent>
                                                            <SelectItem value="read">Read Only</SelectItem>
                                                            <SelectItem value="manage">Read & Manage</SelectItem>
                                                            <SelectItem value="send_as">Send As</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 text-destructive"
                                                        onClick={async () => {
                                                            await API.adminRemoveMailboxShare(s.id);
                                                            loadSharesFor(activeMailboxEmail);
                                                            loadInitial();
                                                        }}
                                                    >
                                                        <Trash2 className="size-4" />
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}

                                        {invitations.map((inv) => (
                                            <div key={inv.id} className="flex items-center justify-between rounded-lg border border-dashed p-3">
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-sm font-medium">{inv.invitee_email}</span>
                                                        <Badge variant="outline" className="text-[10px]">Pending Guest Invite</Badge>
                                                    </div>
                                                    <div className="text-xs text-muted-foreground">
                                                        Role: {inv.role} · Scope: {inv.scope_type}
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    {inv.accept_url && (
                                                        <Button
                                                            variant="secondary"
                                                            size="sm"
                                                            onClick={() => {
                                                                navigator.clipboard.writeText(inv.accept_url);
                                                                toast({ title: "Invite link copied" });
                                                            }}
                                                        >
                                                            Copy Link
                                                        </Button>
                                                    )}
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={async () => {
                                                            await API.adminRevokeShareInvitation(inv.id);
                                                            loadSharesFor(activeMailboxEmail);
                                                            loadInitial();
                                                        }}
                                                    >
                                                        Revoke
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}

                                        {shares.length === 0 && invitations.length === 0 && (
                                            <p className="text-sm text-muted-foreground">No members assigned yet.</p>
                                        )}
                                    </div>
                                )}
                            </>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
