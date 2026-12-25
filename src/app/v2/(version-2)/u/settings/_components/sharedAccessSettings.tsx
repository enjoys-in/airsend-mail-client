"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Users, MailPlus, Trash2, Loader2, Shield, FolderCheck, Inbox } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/components/ui/use-toast";
import { API } from "@/lib/api/handler";
import { useMailStore } from "@/store/mails";
import { useCachedQuery } from "@/hooks/use-cached-query";
import { cacheKey } from "@/lib/cache";
import { mailboxTitle } from "@/lib/mail/mailbox-aliases";

type ShareRole = "read" | "manage" | "send_as";

const ROLE_LABEL: Record<ShareRole, string> = { read: "Read only", manage: "Read & Manage", send_as: "Send As" };
type ScopeType = "mailbox" | "folders";

export default function SharedAccessSettings({ email }: { email: string }) {
    const { toast } = useToast();
    const allMailboxes = useMailStore((s) => s.all_mailbox);
    const allFolders = useMailStore((s) => s.all_folders);
    // Mailboxes others shared with this account (synced to IndexedDB, as the sidebar shows them)
    const sharedWithMe = useMailStore((s) => s.sharedMailboxes);

    const availableFolders = React.useMemo(
        () => [...(allMailboxes || []), ...(allFolders || [])].filter((f: any) => f?.id),
        [allMailboxes, allFolders],
    );

    // Who has access shows at once from the cache and refreshes in the background. Invite links (accept_url
    // carries a one-time token) are kept in memory from the latest answer only, never stored.
    const [acceptUrls, setAcceptUrls] = useState<Map<string, string>>(() => new Map());
    const sharesQuery = useCachedQuery<{ shares: any[]; invitations: any[] }>(
        email ? cacheKey(email, "settings:mailbox-shares") : null,
        async () => {
            const { data } = await API.listMailboxShares(email);
            if (!data?.success) throw new Error(data?.message || "Could not load shares");
            const invitations: any[] = data.result?.invitations || [];
            setAcceptUrls(new Map(invitations.filter((i) => i?.accept_url).map((i) => [String(i.id), String(i.accept_url)])));
            return {
                shares: data.result?.shares || [],
                invitations: invitations.map((inv) => {
                    const rest = { ...inv };
                    delete rest.accept_url;
                    delete rest.token;
                    return rest;
                }),
            };
        },
        { revalidateOnFocus: false },
    );
    const loading = sharesQuery.isLoading;
    const shares = sharesQuery.data?.shares ?? [];
    const invitations = sharesQuery.data?.invitations ?? [];
    const acceptUrlOf = (inv: any): string | undefined => acceptUrls.get(String(inv.id));

    const [inviteeEmail, setInviteeEmail] = useState("");
    const [inviteeName, setInviteeName] = useState("");
    const [role, setRole] = useState<ShareRole>("read");
    const [scopeType, setScopeType] = useState<ScopeType>("mailbox");
    const [selectedFolders, setSelectedFolders] = useState<number[]>([]);
    const [submitting, setSubmitting] = useState(false);

    const { revalidate: revalidateShares, error: sharesError } = sharesQuery;
    const loadShares = useCallback(() => {
        void revalidateShares().catch(() => undefined);
    }, [revalidateShares]);

    useEffect(() => {
        if (!sharesError) return;
        const err = sharesError as any;
        toast({
            title: "Could not load shares",
            description: err?.response?.data?.message || err?.message,
            variant: "destructive",
        });
    }, [sharesError, toast]);

    const toggleFolder = (id: number) => {
        setSelectedFolders((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

    const handleShare = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!inviteeEmail.trim()) return;
        if (scopeType === "folders" && selectedFolders.length === 0) {
            toast({ title: "Select folders", description: "Choose at least one folder to share.", variant: "destructive" });
            return;
        }
        setSubmitting(true);
        try {
            const { data } = await API.createMailboxShare({
                owner_email: email,
                invitee_email: inviteeEmail.trim(),
                invitee_name: inviteeName.trim() || undefined,
                role,
                scope_type: scopeType,
                folder_ids: scopeType === "folders" ? selectedFolders : null,
            });
            if (!data?.success) throw new Error(data?.message || "Failed to share mailbox");
            toast({
                title: data.result?.mode === "invited" ? "Invitation sent" : "Access granted",
                description:
                    data.result?.mode === "invited"
                        ? `Sent a guest invitation email to ${inviteeEmail.trim()}.`
                        : `${inviteeEmail.trim()} now has ${role} access.`,
            });
            setInviteeEmail("");
            setInviteeName("");
            setSelectedFolders([]);
            loadShares();
        } catch (err: any) {
            toast({
                title: "Error",
                description: err?.response?.data?.message || err?.message || "Failed to share",
                variant: "destructive",
            });
        } finally {
            setSubmitting(false);
        }
    };

    const handleRoleChange = async (shareId: string, nextRole: ShareRole) => {
        try {
            const { data } = await API.updateMailboxShare(shareId, { role: nextRole });
            if (!data?.success) throw new Error(data?.message);
            toast({ title: "Permission updated" });
            loadShares();
        } catch (err: any) {
            toast({ title: "Update failed", description: err?.response?.data?.message || err?.message, variant: "destructive" });
        }
    };

    const handleRemove = async (shareId: string) => {
        try {
            await API.deleteMailboxShare(shareId);
            toast({ title: "Access removed" });
            loadShares();
        } catch (err: any) {
            toast({ title: "Remove failed", description: err?.response?.data?.message || err?.message, variant: "destructive" });
        }
    };

    const handleRevokeInvite = async (inviteId: string) => {
        try {
            await API.revokeSharedInvite(inviteId);
            toast({ title: "Invitation revoked" });
            loadShares();
        } catch (err: any) {
            toast({ title: "Revoke failed", description: err?.response?.data?.message || err?.message, variant: "destructive" });
        }
    };

    return (
        <div className="space-y-6 pt-4">
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                        <Users className="size-4 text-primary" />
                        Share Mailbox or Folders
                    </CardTitle>
                    <CardDescription>
                        Share your mailbox or specific folders with same-domain teammates, or invite external collaborators (Gmail, Outlook, etc.) as guest users.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleShare} className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label>Member or Guest Email</Label>
                                <Input
                                    type="email"
                                    required
                                    placeholder="teammate@yourdomain.com or partner@gmail.com"
                                    value={inviteeEmail}
                                    onChange={(e) => setInviteeEmail(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Display Name (optional for guests)</Label>
                                <Input
                                    placeholder="Alex Morgan"
                                    value={inviteeName}
                                    onChange={(e) => setInviteeName(e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label>Permission Level</Label>
                                <Select value={role} onValueChange={(v) => setRole(v as ShareRole)}>
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="read">Read Only</SelectItem>
                                        <SelectItem value="manage">Read & Manage (folders, flags, delete)</SelectItem>
                                        <SelectItem value="send_as">Send As (full manage + send as {email})</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Access Scope</Label>
                                <Select value={scopeType} onValueChange={(v) => setScopeType(v as ScopeType)}>
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="mailbox">Entire Mailbox (all folders)</SelectItem>
                                        <SelectItem value="folders">Specific Folders Only</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        {scopeType === "folders" && (
                            <div className="rounded-lg border p-3 space-y-2">
                                <Label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                    <FolderCheck className="size-3.5" />
                                    Select Folders to Share
                                </Label>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                    {availableFolders.map((f: any) => {
                                        const id = Number(f.id);
                                        return (
                                            <label key={id} className="flex items-center gap-2 text-sm cursor-pointer">
                                                <Checkbox
                                                    checked={selectedFolders.includes(id)}
                                                    onCheckedChange={() => toggleFolder(id)}
                                                />
                                                <span className="truncate">{mailboxTitle(f)}</span>
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        <Button type="submit" disabled={submitting} className="gap-2">
                            {submitting ? <Loader2 className="size-4 animate-spin" /> : <MailPlus className="size-4" />}
                            Grant Access / Send Invite
                        </Button>
                    </form>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                        <Shield className="size-4 text-primary" />
                        Active Members & Pending Invitations
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    {loading ? (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
                            <Loader2 className="size-4 animate-spin" /> Loading...
                        </div>
                    ) : shares.length === 0 && invitations.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No shared members yet.</p>
                    ) : (
                        <div className="space-y-2">
                            {shares.map((s) => (
                                <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium text-sm truncate">{s.member_name}</span>
                                            <Badge variant="outline" className="text-[10px]">
                                                {s.account_origin === "guest" ? "Guest" : "Domain"}
                                            </Badge>
                                            <Badge variant="secondary" className="text-[10px]">
                                                {s.scope_type === "folders" ? `${s.folder_ids?.length || 0} folders` : "Full Mailbox"}
                                            </Badge>
                                        </div>
                                        <div className="text-xs text-muted-foreground truncate">
                                            {s.external_email || s.member_email}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Select value={s.role} onValueChange={(v) => handleRoleChange(s.id, v as ShareRole)}>
                                            <SelectTrigger className="h-8 w-36 text-xs">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="read">Read Only</SelectItem>
                                                <SelectItem value="manage">Read & Manage</SelectItem>
                                                <SelectItem value="send_as">Send As</SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleRemove(s.id)}>
                                            <Trash2 className="size-4" />
                                        </Button>
                                    </div>
                                </div>
                            ))}

                            {invitations.map((inv) => (
                                <div key={inv.id} className="flex items-center justify-between gap-3 rounded-lg border border-dashed p-3">
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium text-sm truncate">{inv.invitee_email}</span>
                                            <Badge variant="outline" className="text-[10px]">Pending Guest Invite</Badge>
                                        </div>
                                        <div className="text-xs text-muted-foreground">
                                            Role: {inv.role} · Scope: {inv.scope_type}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {acceptUrlOf(inv) && (
                                            <Button
                                                variant="secondary"
                                                size="sm"
                                                onClick={() => {
                                                    navigator.clipboard.writeText(acceptUrlOf(inv) ?? "");
                                                    toast({ title: "Invite link copied" });
                                                }}
                                            >
                                                Copy Link
                                            </Button>
                                        )}
                                        <Button variant="outline" size="sm" onClick={() => handleRevokeInvite(inv.id)}>
                                            Revoke
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>

            {sharedWithMe && sharedWithMe.length > 0 && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Inbox className="size-4 text-primary" />
                            Shared with you
                        </CardTitle>
                        <CardDescription>Mailboxes other people gave you access to. They appear under Shared Mailboxes in the mail sidebar.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2">
                        {sharedWithMe.map((box) => (
                            <div key={box.owner_email} className="flex items-center justify-between gap-3 rounded-lg border p-3">
                                <div className="min-w-0">
                                    <div className="truncate text-sm font-medium">{box.name || box.owner_email}</div>
                                    <div className="truncate text-xs text-muted-foreground">
                                        {box.owner_email}
                                        {box.shared_by && <> · Shared by {box.shared_by_name || box.shared_by}</>}
                                    </div>
                                </div>
                                <Badge variant="outline" className="shrink-0 text-[10px]">{ROLE_LABEL[box.role] ?? box.role}</Badge>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
