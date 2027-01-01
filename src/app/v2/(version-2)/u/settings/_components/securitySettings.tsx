"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Fingerprint, KeyRound, Loader2, Lock, ShieldCheck, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/use-toast";
import { API } from "@/lib/api/handler";
import { browserSupportsWebAuthn, startRegistration } from "@simplewebauthn/browser";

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

    // TOTP setup state (QR is fetched server-side; secret never enters DOM or JSON)
    const [qrActive, setQrActive] = useState(false);
    const [qrVersion, setQrVersion] = useState(0);
    const [totpCode, setTotpCode] = useState("");
    const [disableCode, setDisableCode] = useState("");
    const [backupCodes, setBackupCodes] = useState<string[]>([]);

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

    const handleStartTotp = async () => {
        setBusy(true);
        try {
            const { data } = await API.setupTotp();
            if (!data?.success) throw new Error(data?.message);
            setQrActive(true);
            setQrVersion(Date.now());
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
            setQrActive(false);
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
                        Protect your Airsend sign-in with a 6-digit TOTP code from Google Authenticator, Microsoft Authenticator, 1Password, or Authy.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {!totpEnabled && !qrActive && (
                        <Button onClick={handleStartTotp} disabled={busy} className="gap-2">
                            <KeyRound className="size-4" /> Set Up Authenticator App
                        </Button>
                    )}

                    {qrActive && (
                        <form onSubmit={handleEnableTotp} className="space-y-4 rounded-lg border p-4 bg-muted/20">
                            <div className="space-y-2">
                                <Label>Scan QR Code in Your Authenticator App</Label>
                                <div className="inline-flex rounded-xl border bg-white p-3 shadow-xs">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                        src={`/api/v2/security/totp-qr?v=${qrVersion}`}
                                        alt="Authenticator QR Code"
                                        width={192}
                                        height={192}
                                        className="h-44 w-44"
                                    />
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    Scan this QR code with your authenticator app, then enter the 6-digit code below.
                                </p>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Enter 6-digit verification code</Label>
                                <Input
                                    value={totpCode}
                                    onChange={(e) => setTotpCode(e.target.value)}
                                    placeholder="123456"
                                    maxLength={6}
                                    inputMode="numeric"
                                    className="w-40 font-mono tracking-widest"
                                    required
                                />
                            </div>
                            <div className="flex gap-2">
                                <Button type="submit" disabled={busy}>Verify &amp; Enable</Button>
                                <Button type="button" variant="ghost" onClick={() => setQrActive(false)}>Cancel</Button>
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

                    {policy.mfa_enforced && (
                        // The API refuses turning 2FA off then (MfaService.disableTotp): said here, and the form is disabled
                        <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-muted-foreground">
                            <Lock className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                            {totpEnabled
                                ? `Two-factor authentication is enforced by your organization admin, so it can't be turned off (${backupRemaining} backup codes remaining).`
                                : "Two-factor authentication is enforced by your organization admin. Set up an authenticator app to keep signing in."}
                        </div>
                    )}

                    {totpEnabled && (
                        <form onSubmit={handleDisableTotp} className="flex flex-wrap items-end gap-3 pt-2">
                            <fieldset disabled={policy.mfa_enforced} aria-readonly={policy.mfa_enforced} className="contents">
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
                            <Button type="submit" variant="destructive" disabled={busy || policy.mfa_enforced}>Disable 2FA</Button>
                            </fieldset>
                        </form>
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
                            {isUnderOrg || isGuest
                                ? "Your organization admin has turned off passkey sign-in."
                                : "Passkey sign-in is currently disabled."}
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
        </div>
    );
}
