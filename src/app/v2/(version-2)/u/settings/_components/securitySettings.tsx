"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Fingerprint, KeyRound, Loader2, ShieldCheck, Trash2, Copy, Check, Lock } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/use-toast";
import { API } from "@/lib/api/handler";
import { Security } from "@/lib/security";
import { browserSupportsWebAuthn, startRegistration } from "@simplewebauthn/browser";

const sec = new Security();

export default function SecuritySettings({ email: _email }: { email: string }) {
    const { toast } = useToast();
    const [loading, setLoading] = useState(true);
    const [totpEnabled, setTotpEnabled] = useState(false);
    const [backupRemaining, setBackupRemaining] = useState(0);
    const [passkeys, setPasskeys] = useState<any[]>([]);
    const [isUnderOrg, setIsUnderOrg] = useState(false);
    const [isGuest, setIsGuest] = useState(false);
    const [policy, setPolicy] = useState({
        change_on_first_login: false,
        passkey_enabled: true,
        mfa_enforced: false,
    });

    // TOTP setup state
    const [setupSecret, setSetupSecret] = useState<string | null>(null);
    const [otpauthUrl, setOtpauthUrl] = useState<string | null>(null);
    const [totpCode, setTotpCode] = useState("");
    const [disableCode, setDisableCode] = useState("");
    const [backupCodes, setBackupCodes] = useState<string[]>([]);
    const [copiedSecret, setCopiedSecret] = useState(false);

    // Self password change (independent users)
    const [currentPw, setCurrentPw] = useState("");
    const [newPw, setNewPw] = useState("");
    const [confirmPw, setConfirmPw] = useState("");

    // Passkey registration state
    const [deviceName, setDeviceName] = useState("");
    const [busy, setBusy] = useState(false);

    const loadStatus = useCallback(async () => {
        setLoading(true);
        try {
            const { data } = await API.getMfaStatus();
            if (data?.success && data.result) {
                setTotpEnabled(Boolean(data.result.totp_enabled));
                setBackupRemaining(Number(data.result.backup_codes_remaining || 0));
                setPasskeys(Array.isArray(data.result.passkeys) ? data.result.passkeys : []);
                setIsUnderOrg(Boolean(data.result.is_under_org));
                setIsGuest(Boolean(data.result.is_guest));
                if (data.result.policy) setPolicy(data.result.policy);
            }
        } catch {
            // ignore
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadStatus();
    }, [loadStatus]);

    const handleTogglePasskeyPolicy = async (enabled: boolean) => {
        setBusy(true);
        try {
            const { data } = await API.updateSelfSecurityPolicy({ passkey_enabled: enabled });
            if (!data?.success) throw new Error(data?.message);
            setPolicy(data.result);
            toast({ title: `Passkeys ${enabled ? "enabled" : "disabled"}` });
        } catch (err: any) {
            toast({ title: "Update failed", description: err?.response?.data?.message || err?.message, variant: "destructive" });
        } finally {
            setBusy(false);
        }
    };

    const handleChangePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newPw.length < 8) {
            toast({ title: "Password too short", description: "Minimum 8 characters required.", variant: "destructive" });
            return;
        }
        if (newPw !== confirmPw) {
            toast({ title: "Passwords do not match", variant: "destructive" });
            return;
        }
        setBusy(true);
        try {
            const { data } = await API.changeSelfPassword({
                current_password: sec.encryptAES(currentPw),
                new_password: sec.encryptAES(newPw),
            });
            if (!data?.success) throw new Error(data?.message);
            setCurrentPw("");
            setNewPw("");
            setConfirmPw("");
            toast({ title: "Password updated" });
        } catch (err: any) {
            toast({ title: "Error", description: err?.response?.data?.message || err?.message, variant: "destructive" });
        } finally {
            setBusy(false);
        }
    };

    const handleStartTotp = async () => {
        setBusy(true);
        try {
            const { data } = await API.setupTotp();
            if (!data?.success) throw new Error(data?.message);
            setSetupSecret(data.result.secret);
            setOtpauthUrl(data.result.otpauth_url);
            setBackupCodes([]);
        } catch (err: any) {
            toast({ title: "Error", description: err?.response?.data?.message || err?.message, variant: "destructive" });
        } finally {
            setBusy(false);
        }
    };

    const handleEnableTotp = async (e: React.FormEvent) => {
        e.preventDefault();
        setBusy(true);
        try {
            const { data } = await API.enableTotp(totpCode.trim());
            if (!data?.success) throw new Error(data?.message);
            setTotpEnabled(true);
            setBackupCodes(data.result?.backup_codes || []);
            setSetupSecret(null);
            setOtpauthUrl(null);
            setTotpCode("");
            toast({ title: "2FA Enabled", description: "Save your backup codes somewhere safe." });
            loadStatus();
        } catch (err: any) {
            toast({ title: "Verification failed", description: err?.response?.data?.message || err?.message, variant: "destructive" });
        } finally {
            setBusy(false);
        }
    };

    const handleDisableTotp = async (e: React.FormEvent) => {
        e.preventDefault();
        setBusy(true);
        try {
            const { data } = await API.disableTotp(disableCode.trim());
            if (!data?.success) throw new Error(data?.message);
            setTotpEnabled(false);
            setDisableCode("");
            setBackupCodes([]);
            toast({ title: "2FA Disabled" });
            loadStatus();
        } catch (err: any) {
            toast({ title: "Failed", description: err?.response?.data?.message || err?.message, variant: "destructive" });
        } finally {
            setBusy(false);
        }
    };

    const handleAddPasskey = async () => {
        if (!browserSupportsWebAuthn()) {
            toast({ title: "Unsupported", description: "WebAuthn Passkeys are not supported in this browser.", variant: "destructive" });
            return;
        }
        setBusy(true);
        try {
            const optRes = await API.passkeyRegisterOptions();
            if (!optRes.data?.success) throw new Error(optRes.data?.message);
            const { challenge_id, options } = optRes.data.result;

            const credential = await startRegistration({ optionsJSON: options });

            const verifyRes = await API.passkeyRegisterVerify({
                challenge_id,
                credential,
                device_name: deviceName.trim() || "My Passkey",
            });
            if (!verifyRes.data?.success) throw new Error(verifyRes.data?.message);

            setDeviceName("");
            toast({ title: "Passkey registered" });
            loadStatus();
        } catch (err: any) {
            toast({ title: "Registration failed", description: err?.response?.data?.message || err?.message, variant: "destructive" });
        } finally {
            setBusy(false);
        }
    };

    const handleDeletePasskey = async (id: string) => {
        try {
            await API.deletePasskey(id);
            toast({ title: "Passkey removed" });
            loadStatus();
        } catch (err: any) {
            toast({ title: "Error", description: err?.response?.data?.message || err?.message, variant: "destructive" });
        }
    };

    if (loading) {
        return (
            <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Loading security settings...
            </div>
        );
    }

    const canSelfManagePolicy = !isUnderOrg && !isGuest;

    return (
        <div className="space-y-6 pt-4">
            {isUnderOrg && (
                <Card className="border-primary/30 bg-primary/5">
                    <CardContent className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-medium">
                            Security policies are managed by your organization administrator.
                        </span>
                        <div className="flex gap-2">
                            <Badge variant={policy.passkey_enabled ? "default" : "secondary"}>
                                Passkeys: {policy.passkey_enabled ? "Allowed" : "Disabled by Admin"}
                            </Badge>
                            <Badge variant={policy.mfa_enforced ? "default" : "outline"}>
                                MFA: {policy.mfa_enforced ? "Required by Org" : "Optional"}
                            </Badge>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* TOTP Authenticator Section */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center justify-between text-base">
                        <span className="flex items-center gap-2">
                            <ShieldCheck className="size-4 text-primary" />
                            Authenticator App (TOTP)
                        </span>
                        <Badge variant={totpEnabled ? "default" : "secondary"}>
                            {totpEnabled ? "Enabled" : "Disabled"}
                        </Badge>
                    </CardTitle>
                    <CardDescription>
                        Protect your Airsend sign-in with a 6-digit TOTP code from Google Authenticator, 1Password, or Authy.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {!totpEnabled && !setupSecret && (
                        <Button onClick={handleStartTotp} disabled={busy} className="gap-2">
                            <KeyRound className="size-4" /> Set Up Authenticator App
                        </Button>
                    )}

                    {setupSecret && (
                        <form onSubmit={handleEnableTotp} className="space-y-4 rounded-lg border p-4 bg-muted/20">
                            <div className="space-y-1.5">
                                <Label>Manual Setup Secret (enter into your Authenticator app)</Label>
                                <div className="flex items-center gap-2">
                                    <Input value={setupSecret} readOnly className="font-mono text-xs" />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="icon"
                                        onClick={() => {
                                            navigator.clipboard.writeText(setupSecret);
                                            setCopiedSecret(true);
                                            setTimeout(() => setCopiedSecret(false), 1500);
                                        }}
                                    >
                                        {copiedSecret ? <Check className="size-4" /> : <Copy className="size-4" />}
                                    </Button>
                                </div>
                                {otpauthUrl && (
                                    <p className="text-[11px] text-muted-foreground break-all">
                                        URI: <code>{otpauthUrl}</code>
                                    </p>
                                )}
                            </div>
                            <div className="space-y-1.5">
                                <Label>Enter 6-digit verification code</Label>
                                <Input
                                    value={totpCode}
                                    onChange={(e) => setTotpCode(e.target.value)}
                                    placeholder="123456"
                                    maxLength={6}
                                    className="w-40 font-mono tracking-widest"
                                    required
                                />
                            </div>
                            <div className="flex gap-2">
                                <Button type="submit" disabled={busy}>Verify &amp; Enable</Button>
                                <Button type="button" variant="ghost" onClick={() => setSetupSecret(null)}>Cancel</Button>
                            </div>
                        </form>
                    )}

                    {backupCodes.length > 0 && (
                        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 space-y-2">
                            <div className="text-sm font-semibold">Single-Use Backup Codes</div>
                            <p className="text-xs text-muted-foreground">Store these codes safely — they are shown only once.</p>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs pt-1">
                                {backupCodes.map((c) => (
                                    <div key={c} className="rounded bg-background px-2 py-1 border text-center">{c}</div>
                                ))}
                            </div>
                        </div>
                    )}

                    {totpEnabled && !policy.mfa_enforced && (
                        <form onSubmit={handleDisableTotp} className="flex flex-wrap items-end gap-3 pt-2">
                            <div className="space-y-1">
                                <Label className="text-xs">Enter current code to disable 2FA ({backupRemaining} backup codes left)</Label>
                                <Input
                                    value={disableCode}
                                    onChange={(e) => setDisableCode(e.target.value)}
                                    placeholder="6-digit or backup code"
                                    className="w-56 font-mono"
                                    required
                                />
                            </div>
                            <Button type="submit" variant="destructive" disabled={busy}>Disable 2FA</Button>
                        </form>
                    )}

                    {totpEnabled && policy.mfa_enforced && (
                        <p className="text-xs text-muted-foreground">
                            Two-factor authentication cannot be disabled while enforced by your organization ({backupRemaining} backup codes remaining).
                        </p>
                    )}
                </CardContent>
            </Card>

            {/* Passkeys Section */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center justify-between text-base">
                        <span className="flex items-center gap-2">
                            <Fingerprint className="size-4 text-primary" />
                            Passkeys (Passwordless Sign-In)
                        </span>
                        {canSelfManagePolicy && (
                            <div className="flex items-center gap-2 text-xs font-normal">
                                <span className="text-muted-foreground">Enabled</span>
                                <Switch
                                    checked={policy.passkey_enabled}
                                    disabled={busy}
                                    onCheckedChange={handleTogglePasskeyPolicy}
                                />
                            </div>
                        )}
                    </CardTitle>
                    <CardDescription>
                        Register Touch ID, Face ID, Windows Hello, or a hardware security key to sign in at <code>/v2</code>.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {!policy.passkey_enabled ? (
                        <p className="text-sm text-muted-foreground">
                            Passkey sign-in is currently disabled.
                        </p>
                    ) : (
                        <>
                            <div className="flex flex-wrap items-end gap-3">
                                <div className="space-y-1 flex-1 min-w-[200px]">
                                    <Label>Passkey Label</Label>
                                    <Input
                                        value={deviceName}
                                        onChange={(e) => setDeviceName(e.target.value)}
                                        placeholder="MacBook Touch ID / Windows Hello"
                                    />
                                </div>
                                <Button type="button" onClick={handleAddPasskey} disabled={busy} className="gap-2">
                                    <Fingerprint className="size-4" /> Add Passkey
                                </Button>
                            </div>

                            {passkeys.length === 0 ? (
                                <p className="text-sm text-muted-foreground">No passkeys registered yet.</p>
                            ) : (
                                <div className="space-y-2">
                                    {passkeys.map((pk) => (
                                        <div key={pk.id} className="flex items-center justify-between rounded-lg border p-3">
                                            <div>
                                                <div className="text-sm font-medium">{pk.device_name}</div>
                                                <div className="text-xs text-muted-foreground">
                                                    Added {new Date(pk.created_at).toLocaleDateString()}
                                                    {pk.last_used_at ? ` · Last used ${new Date(pk.last_used_at).toLocaleDateString()}` : ""}
                                                </div>
                                            </div>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 text-destructive"
                                                onClick={() => handleDeletePasskey(pk.id)}
                                            >
                                                <Trash2 className="size-4" />
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </>
                    )}
                </CardContent>
            </Card>

            {/* Self-service password change for independent users */}
            {canSelfManagePolicy && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Lock className="size-4 text-primary" />
                            Change Password
                        </CardTitle>
                        <CardDescription>
                            Update your Airsend account password.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleChangePassword} className="grid gap-3 max-w-md">
                            <div className="space-y-1">
                                <Label>Current Password</Label>
                                <Input type="password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} required />
                            </div>
                            <div className="space-y-1">
                                <Label>New Password</Label>
                                <Input type="password" minLength={8} value={newPw} onChange={(e) => setNewPw(e.target.value)} required />
                            </div>
                            <div className="space-y-1">
                                <Label>Confirm New Password</Label>
                                <Input type="password" minLength={8} value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} required />
                            </div>
                            <Button type="submit" disabled={busy} className="w-fit">Update Password</Button>
                        </form>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
