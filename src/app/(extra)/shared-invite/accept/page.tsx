"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, AlertCircle, Lock, User, Mail, ArrowRight, Loader2, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { API } from "@/lib/api/handler";

interface VerifySharedInviteResult {
    token: string;
    invitee_email: string;
    invitee_name: string | null;
    mailbox_email: string;
    mailbox_name: string;
    role: string;
    scope_type: string;
    requires_account_setup: boolean;
    expires_at: string;
}

export default function AcceptSharedInvitePage() {
    return (
        <React.Suspense
            fallback={
                <div className="min-h-screen flex items-center justify-center bg-muted/20">
                    <Loader2 className="w-8 h-8 animate-spin text-primary" />
                </div>
            }
        >
            <AcceptSharedInviteContent />
        </React.Suspense>
    );
}

function AcceptSharedInviteContent() {
    const searchParams = useSearchParams();
    const { toast } = useToast();
    const token = searchParams.get("token") || "";

    const [loading, setLoading] = React.useState(true);
    const [invitation, setInvitation] = React.useState<VerifySharedInviteResult | null>(null);
    const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

    const [name, setName] = React.useState("");
    const [password, setPassword] = React.useState("");
    const [confirmPassword, setConfirmPassword] = React.useState("");
    const [submitting, setSubmitting] = React.useState(false);
    const [accepted, setAccepted] = React.useState<any | null>(null);

    React.useEffect(() => {
        if (!token) {
            setErrorMessage("No invitation token found in link.");
            setLoading(false);
            return;
        }
        API.verifySharedInvite(token)
            .then((res) => {
                if (res.data?.success && res.data?.result) {
                    const inv = res.data.result as VerifySharedInviteResult;
                    setInvitation(inv);
                    setName(inv.invitee_name || "");
                } else {
                    setErrorMessage(res.data?.message || "Invalid or expired invitation.");
                }
            })
            .catch((err) => {
                setErrorMessage(err?.response?.data?.message || err?.message || "Could not verify invitation.");
            })
            .finally(() => setLoading(false));
    }, [token]);

    const handleAccept = async (e: React.FormEvent) => {
        e.preventDefault();
        if (invitation?.requires_account_setup) {
            if (!password || password.length < 8) {
                toast({ title: "Password too short", description: "Minimum 8 characters required.", variant: "destructive" });
                return;
            }
            if (password !== confirmPassword) {
                toast({ title: "Passwords do not match", variant: "destructive" });
                return;
            }
        }
        setSubmitting(true);
        try {
            const { data } = await API.acceptSharedInvite({
                token,
                name: name.trim() || undefined,
                password: invitation?.requires_account_setup ? password : undefined,
            });
            if (!data?.success) throw new Error(data?.message || "Failed to accept invitation");
            setAccepted(data.result);
            toast({ title: "Invitation accepted", description: "You can now sign in to access the shared mailbox." });
        } catch (err: any) {
            toast({
                title: "Error",
                description: err?.response?.data?.message || err?.message || "Could not accept invitation",
                variant: "destructive",
            });
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-muted/20">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
        );
    }

    if (errorMessage) {
        return (
            <div className="min-h-screen flex items-center justify-center p-4 bg-muted/20">
                <Card className="w-full max-w-md">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-destructive">
                            <AlertCircle className="size-5" /> Invitation Unavailable
                        </CardTitle>
                        <CardDescription>{errorMessage}</CardDescription>
                    </CardHeader>
                </Card>
            </div>
        );
    }

    if (accepted) {
        return (
            <div className="min-h-screen flex items-center justify-center p-4 bg-muted/20">
                <Card className="w-full max-w-md">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-emerald-600">
                            <CheckCircle2 className="size-5" /> Access Activated
                        </CardTitle>
                        <CardDescription>
                            Sign in with <strong>{accepted.email}</strong> to open shared mailbox <strong>{accepted.mailbox_email}</strong>.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Button asChild className="w-full gap-2">
                            <Link href="/v2">
                                Go to Sign In <ArrowRight className="size-4" />
                            </Link>
                        </Button>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="min-h-screen flex items-center justify-center p-4 bg-muted/20">
            <Card className="w-full max-w-md">
                <CardHeader>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                        <Shield className="size-3.5 text-primary" /> Airsend Guest Access
                    </div>
                    <CardTitle>Accept Shared Mailbox Invitation</CardTitle>
                    <CardDescription>
                        You have been invited to <strong>{invitation?.mailbox_name}</strong> ({invitation?.mailbox_email}).
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="mb-4 flex flex-wrap gap-2">
                        <Badge variant="secondary">Login: {invitation?.invitee_email}</Badge>
                        <Badge variant="outline">Role: {invitation?.role}</Badge>
                        <Badge variant="outline">Scope: {invitation?.scope_type}</Badge>
                    </div>

                    <form onSubmit={handleAccept} className="space-y-4">
                        {invitation?.requires_account_setup && (
                            <>
                                <div className="space-y-1.5">
                                    <Label className="flex items-center gap-1.5">
                                        <User className="size-3.5" /> Your Name
                                    </Label>
                                    <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your display name" required />
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="flex items-center gap-1.5">
                                        <Mail className="size-3.5" /> Sign-In Email
                                    </Label>
                                    <Input value={invitation?.invitee_email || ""} disabled />
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="flex items-center gap-1.5">
                                        <Lock className="size-3.5" /> Password
                                    </Label>
                                    <Input
                                        type="password"
                                        required
                                        minLength={8}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="At least 8 characters"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Confirm Password</Label>
                                    <Input
                                        type="password"
                                        required
                                        minLength={8}
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        placeholder="Re-enter password"
                                    />
                                </div>
                            </>
                        )}

                        <Button type="submit" disabled={submitting} className="w-full gap-2">
                            {submitting ? <Loader2 className="size-4 animate-spin" /> : null}
                            Accept & Activate Access
                        </Button>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}
