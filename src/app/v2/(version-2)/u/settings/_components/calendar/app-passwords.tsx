"use client";

import { memo, useCallback, useEffect, useState } from "react";
import { formatDistanceToNow, format } from "date-fns";
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SettingsSection } from "../shared";
import type { CalDevAppPassword } from "@/app/v2/(version-2)/(home)/calender/_lib/caldev-types";
import {
  APP_PASSWORD_MAX_LENGTH,
  APP_PASSWORD_MIN_LENGTH,
  createAppPassword,
  deleteAppPassword,
  getCalDevBaseURL,
  listAppPasswords,
  updateAppPassword,
} from "@/app/v2/(version-2)/(home)/calender/_lib/caldev-api";

/** Fired after any app password changes, so every list on the page reloads. */
export const APP_PASSWORDS_CHANGED = "caldev:app-passwords-changed";

export function notifyAppPasswordsChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(APP_PASSWORDS_CHANGED));
  }
}

/**
 * The CalDAV server address to give calendar apps: the server's /dav/ root, which answers a signed-in PROPFIND with
 * the user's principal. Apps that discover the server from the bare host use /.well-known/caldav, which redirects there.
 */
export function calDavServerURL(): string {
  const base = getCalDevBaseURL().replace(/\/+$/, "");
  return base ? `${base}/dav/` : "";
}

function errorMessage(err: unknown, fallback: string): string {
  const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
  return message || fallback;
}

function choiceError(password: string): string {
  if (password.length < APP_PASSWORD_MIN_LENGTH) {
    return `Use at least ${APP_PASSWORD_MIN_LENGTH} characters.`;
  }
  if (new TextEncoder().encode(password).length > APP_PASSWORD_MAX_LENGTH) {
    return `Use at most ${APP_PASSWORD_MAX_LENGTH} characters.`;
  }
  return "";
}

/* -------------------------------------------------------------------------- */
/* Copy button                                                                */
/* -------------------------------------------------------------------------- */

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Couldn't copy. Select the text and copy it instead.");
    }
  }, [value]);
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="size-8 shrink-0 rounded-lg"
      onClick={copy}
      aria-label={`Copy ${label}`}
      title={`Copy ${label}`}
    >
      {copied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
    </Button>
  );
}

/* -------------------------------------------------------------------------- */
/* Create / change dialog                                                     */
/* -------------------------------------------------------------------------- */

export interface AppPasswordDialogProps {
  open: boolean;
  /** "create" asks for a name too; "change" replaces an existing password. */
  mode: "create" | "change";
  /** The app password being changed (mode "change"). */
  target?: CalDevAppPassword | null;
  defaultLabel?: string;
  /** Account the password signs in to, shown with the result. */
  email?: string;
  /** Shown as a secondary button (e.g. "Skip for now"); omit to show "Cancel". */
  dismissLabel?: string;
  /** mid of the mailbox, for creating the default calendar first. */
  mid?: string | null;
  onClose: () => void;
  /** Called after the password is saved. */
  onDone?: (result: CalDevAppPassword) => void;
}

export function AppPasswordDialog({
  open,
  mode,
  target,
  defaultLabel = "",
  email,
  dismissLabel,
  mid,
  onClose,
  onDone,
}: AppPasswordDialogProps) {
  const [label, setLabel] = useState(defaultLabel);
  const [kind, setKind] = useState<"generate" | "choose">("generate");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [revealed, setRevealed] = useState<CalDevAppPassword | null>(null);

  useEffect(() => {
    if (open) {
      setLabel(defaultLabel);
      setKind("generate");
      setPassword("");
      setError("");
      setRevealed(null);
    }
  }, [open, defaultLabel]);

  const submit = useCallback(async () => {
    if (kind === "choose") {
      const problem = choiceError(password);
      if (problem) {
        setError(problem);
        return;
      }
    }
    setSaving(true);
    setError("");
    try {
      const chosen = kind === "choose" ? password : undefined;
      const result =
        mode === "create"
          ? await createAppPassword(label.trim() || "App password", chosen, mid)
          : await updateAppPassword(target!.id, chosen ? { password: chosen } : { generate: true });
      notifyAppPasswordsChanged();
      onDone?.(result);
      if (result.password) {
        setRevealed(result);
      } else {
        toast.success(mode === "create" ? "App password created." : "Password changed. Apps using the old one are signed out.");
        onClose();
      }
    } catch (err) {
      setError(errorMessage(err, mode === "create" ? "Couldn't create the app password." : "Couldn't change the password."));
    } finally {
      setSaving(false);
    }
  }, [kind, password, mode, label, mid, target, onDone, onClose]);

  const title = revealed
    ? "Copy your app password"
    : mode === "create"
      ? "New app password"
      : `Change password${target ? ` for "${target.label}"` : ""}`;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v && !saving) onClose(); }}>
      <DialogContent
        className="sm:max-w-md rounded-2xl"
        onPointerDownOutside={(e) => e.preventDefault()}
        hideCloseButton={!!revealed}
      >
        <DialogHeader>
          <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-2">
            {revealed ? <ShieldCheck className="size-5" /> : <KeyRound className="size-5" />}
          </div>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="text-xs sm:text-sm">
            {revealed
              ? "This is the only time it is shown. Copy it into your calendar app now."
              : mode === "create"
                ? "Calendar apps such as Apple Calendar, Thunderbird and AirSend Mail desktop sign in with your email address and an app password."
                : "Apps still using the old password are signed out at once and need the new one."}
          </DialogDescription>
        </DialogHeader>

        {revealed ? (
          <div className="space-y-3 py-2">
            <div className="flex items-center gap-2 rounded-xl border bg-muted/40 px-3 py-2">
              <code className="flex-1 font-mono text-base tracking-wider select-all">{revealed.password}</code>
              <CopyButton value={revealed.password!} label="app password" />
            </div>
            {email && (
              <p className="text-xs text-muted-foreground">
                Sign in as <span className="font-medium text-foreground">{email}</span> with this password.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-4 py-2">
            {mode === "create" && (
              <div className="space-y-1.5">
                <Label htmlFor="app-password-label" className="text-xs sm:text-sm font-medium">Name</Label>
                <Input
                  id="app-password-label"
                  placeholder="e.g. MacBook Calendar, iPhone"
                  value={label}
                  maxLength={256}
                  onChange={(e) => setLabel(e.target.value)}
                  className="h-9 text-xs sm:text-sm rounded-xl"
                />
                <p className="text-[11px] text-muted-foreground">Use one app password per device, so you can revoke just that one.</p>
              </div>
            )}
            <RadioGroup value={kind} onValueChange={(v) => { setKind(v as "generate" | "choose"); setError(""); }} className="gap-2">
              <label className="flex items-start gap-3 rounded-xl border p-3 cursor-pointer has-[:checked]:border-primary/50 has-[:checked]:bg-primary/5">
                <RadioGroupItem value="generate" className="mt-0.5" />
                <span className="space-y-0.5">
                  <span className="block text-sm font-medium">Generate a strong password</span>
                  <span className="block text-xs text-muted-foreground">Recommended. Shown once after you continue.</span>
                </span>
              </label>
              <label className="flex items-start gap-3 rounded-xl border p-3 cursor-pointer has-[:checked]:border-primary/50 has-[:checked]:bg-primary/5">
                <RadioGroupItem value="choose" className="mt-0.5" />
                <span className="space-y-0.5">
                  <span className="block text-sm font-medium">Choose my own</span>
                  <span className="block text-xs text-muted-foreground">
                    {APP_PASSWORD_MIN_LENGTH} to {APP_PASSWORD_MAX_LENGTH} characters. Don&apos;t reuse your mail password.
                  </span>
                </span>
              </label>
            </RadioGroup>
            {kind === "choose" && (
              <Input
                type="password"
                autoComplete="new-password"
                placeholder="App password"
                value={password}
                onChange={(e) => { setPassword(e.target.value); setError(""); }}
                onKeyDown={(e) => e.key === "Enter" && submit()}
                className="h-9 text-xs sm:text-sm rounded-xl"
                autoFocus
              />
            )}
            {error && <p className="text-destructive text-xs">{error}</p>}
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          {revealed ? (
            <Button onClick={onClose} className="rounded-xl px-5">Done</Button>
          ) : (
            <>
              <Button variant="ghost" onClick={onClose} disabled={saving} className="rounded-xl">
                {dismissLabel ?? "Cancel"}
              </Button>
              <Button onClick={submit} disabled={saving} className="rounded-xl px-5">
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                {mode === "create" ? "Create" : "Change password"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* -------------------------------------------------------------------------- */
/* Rename dialog                                                              */
/* -------------------------------------------------------------------------- */

function RenameDialog({
  target,
  onClose,
}: {
  target: CalDevAppPassword | null;
  onClose: () => void;
}) {
  const [label, setLabel] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (target) setLabel(target.label);
  }, [target]);

  const save = useCallback(async () => {
    if (!target || !label.trim()) return;
    setSaving(true);
    try {
      await updateAppPassword(target.id, { label: label.trim() });
      notifyAppPasswordsChanged();
      toast.success("App password renamed.");
      onClose();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't rename the app password."));
    } finally {
      setSaving(false);
    }
  }, [target, label, onClose]);

  return (
    <Dialog open={!!target} onOpenChange={(v) => { if (!v && !saving) onClose(); }}>
      <DialogContent className="sm:max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle>Rename app password</DialogTitle>
        </DialogHeader>
        <Input
          value={label}
          maxLength={256}
          onChange={(e) => setLabel(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && save()}
          className="h-9 text-xs sm:text-sm rounded-xl"
          autoFocus
        />
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="ghost" onClick={onClose} disabled={saving} className="rounded-xl">Cancel</Button>
          <Button onClick={save} disabled={saving || !label.trim()} className="rounded-xl px-5">
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* -------------------------------------------------------------------------- */
/* Section                                                                    */
/* -------------------------------------------------------------------------- */

function lastUsed(value: string | null): string {
  if (!value) return "Never";
  return formatDistanceToNow(new Date(value), { addSuffix: true });
}

interface AppPasswordsSectionProps {
  /** The mailbox whose calendar this is: the username for CalDAV apps. */
  email: string;
  /** True while the calendar is turned off for this mailbox. */
  disabled: boolean;
  mid?: string | null;
}

function AppPasswordsSection({ email, disabled, mid }: AppPasswordsSectionProps) {
  const [items, setItems] = useState<CalDevAppPassword[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [creating, setCreating] = useState(false);
  const [changing, setChanging] = useState<CalDevAppPassword | null>(null);
  const [renaming, setRenaming] = useState<CalDevAppPassword | null>(null);
  const [revoking, setRevoking] = useState<CalDevAppPassword | null>(null);
  const [revokeBusy, setRevokeBusy] = useState(false);

  const load = useCallback(async () => {
    if (disabled) return;
    setLoading(true);
    setLoadError("");
    try {
      setItems(await listAppPasswords());
    } catch (err) {
      setLoadError(errorMessage(err, "Couldn't load your app passwords."));
    } finally {
      setLoading(false);
    }
  }, [disabled]);

  useEffect(() => {
    load();
    window.addEventListener(APP_PASSWORDS_CHANGED, load);
    return () => window.removeEventListener(APP_PASSWORDS_CHANGED, load);
  }, [load]);

  const revoke = useCallback(async () => {
    if (!revoking) return;
    setRevokeBusy(true);
    try {
      await deleteAppPassword(revoking.id);
      notifyAppPasswordsChanged();
      toast.success(`"${revoking.label}" revoked. Apps using it are signed out.`);
      setRevoking(null);
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't revoke the app password."));
    } finally {
      setRevokeBusy(false);
    }
  }, [revoking]);

  const server = calDavServerURL();

  return (
    <SettingsSection
      title="Calendar apps & app passwords"
      description="Connect Apple Calendar, Thunderbird or AirSend Mail desktop to this mailbox's calendar"
      icon={<KeyRound className="size-4" />}
      action={
        <Button
          size="sm"
          onClick={() => setCreating(true)}
          disabled={disabled}
          className="rounded-xl"
        >
          <Plus className="size-4 mr-1.5" />
          New app password
        </Button>
      }
    >
      {disabled ? (
        <p className="text-sm text-muted-foreground py-2">
          Turn on <span className="font-medium text-foreground">Enable CalDAV Calendar</span> above to connect calendar apps.
        </p>
      ) : (
        <div className="space-y-5">
          {/* Connection details */}
          <div className="grid gap-2 sm:grid-cols-3">
            {[
              { name: "Server", value: server },
              { name: "Username", value: email },
              { name: "Password", value: "" },
            ].map((row) => (
              <div key={row.name} className="rounded-xl border bg-muted/30 px-3 py-2 min-w-0">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{row.name}</p>
                {row.value ? (
                  <div className="flex items-center gap-1 min-w-0">
                    <code className="flex-1 truncate text-xs sm:text-sm" title={row.value}>{row.value}</code>
                    <CopyButton value={row.value} label={row.name.toLowerCase()} />
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm py-1.5">An app password from the list below</p>
                )}
              </div>
            ))}
          </div>

          {/* List */}
          {loading && items.length === 0 ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
              <Loader2 className="size-4 animate-spin" /> Loading app passwords…
            </div>
          ) : loadError ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3">
              <p className="text-sm text-destructive">{loadError}</p>
              <Button size="sm" variant="outline" onClick={load} className="rounded-xl">
                <RefreshCw className="size-4 mr-1.5" /> Retry
              </Button>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-dashed p-6 text-center space-y-2">
              <p className="text-sm font-medium">No app passwords yet</p>
              <p className="text-xs text-muted-foreground">Create one for each device or app you connect to your calendar.</p>
            </div>
          ) : (
            <div className="rounded-xl border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead className="hidden sm:table-cell">Created</TableHead>
                    <TableHead>Last used</TableHead>
                    <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.label}</TableCell>
                      <TableCell className="hidden sm:table-cell text-muted-foreground text-xs">
                        {format(new Date(item.created_at), "d MMM yyyy")}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-xs">{lastUsed(item.last_used_at)}</TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="size-8 rounded-lg" aria-label={`Actions for ${item.label}`}>
                              <MoreHorizontal className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => setRenaming(item)}>
                              <Pencil className="size-4 mr-2" /> Rename
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setChanging(item)}>
                              <RefreshCw className="size-4 mr-2" /> Change password
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setRevoking(item)}>
                              <Trash2 className="size-4 mr-2" /> Revoke
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      )}

      <AppPasswordDialog
        open={creating}
        mode="create"
        email={email}
        mid={mid}
        onClose={() => setCreating(false)}
      />
      <AppPasswordDialog
        open={!!changing}
        mode="change"
        target={changing}
        email={email}
        onClose={() => setChanging(null)}
      />
      <RenameDialog target={renaming} onClose={() => setRenaming(null)} />

      <AlertDialog open={!!revoking} onOpenChange={(v) => { if (!v && !revokeBusy) setRevoking(null); }}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke &ldquo;{revoking?.label}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              Apps signed in with this password are signed out at once and can&apos;t sync your calendar until you give them a new one.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={revokeBusy} className="rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); revoke(); }}
              disabled={revokeBusy}
              className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {revokeBusy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Revoke
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsSection>
  );
}

export default memo(AppPasswordsSection);
