"use client";

import React, { useState, useCallback, useRef, useEffect, useMemo, type KeyboardEvent } from "react";
import {
    Forward,
    ExternalLink,
    Reply,
    Send,
    Trash2,
    X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useMailStore } from "@/store/mails";
import { useAppSelector } from "@/store/hooks";
import { API } from "@/lib/api/handler";
import { toast } from "sonner";
import { AxiosError } from "axios";
import { airsendDB } from "@/db";
import { useDefaultReplyFrom } from "@/lib/mail/from-options";
import { MailEditor, useHtmlEditor, isServerAttachmentId, type AttachmentWithProgress } from "@/app/v2/(version-2)/u/compose/_components/mail-editor/mail-editor";
import { ExternalRecipientsBanner } from "@/app/v2/(version-2)/u/compose/_components/ExternalRecipientsBanner";
import { formatShortcut } from "@/app/v2/(version-2)/u/compose/_components/mail-editor/toolbar-parts";
import { replyThreadingFor } from "@/lib/mail/reply-headers";
import {
    type ReplyMode,
    type WrittenReply,
    getDecryptedFields,
    buildReplyBody,
    buildForwardBody,
} from "./use-mail-actions";

// ─── Chip helpers ────────────────────────────────────────────────────────────

interface EmailChip {
    id: string;
    email: string;
    isValid: boolean;
}

function validateEmail(email: string) {
    const plain = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const named = /^.+<([^\s@]+@[^\s@]+\.[^\s@]+)>$/.test(email);
    return plain || named;
}

/** Parse "Name <email>" format */
function parseEmailChip(raw: string): { name: string | null; address: string } {
    const match = raw.match(/^(.+?)\s*<([^\s@]+@[^\s@]+\.[^\s@]+)>$/);
    if (match) return { name: match[1].trim(), address: match[2] };
    return { name: null, address: raw };
}

function getChipDisplay(raw: string): string {
    const { name } = parseEmailChip(raw);
    return name || raw;
}

function getChipInitial(raw: string): string {
    const { name, address } = parseEmailChip(raw);
    return (name || address || "?").charAt(0).toUpperCase();
}

function ChipInput({
    label,
    chips,
    setChips,
}: {
    label: string;
    chips: EmailChip[];
    setChips: React.Dispatch<React.SetStateAction<EmailChip[]>>;
}) {
    const [input, setInput] = useState("");

    const addChip = useCallback(
        (raw: string) => {
            const email = raw.trim();
            if (!email) return;
            setChips((prev) => [
                ...prev,
                { id: `${Date.now()}-${Math.random()}`, email, isValid: validateEmail(email) },
            ]);
            setInput("");
        },
        [setChips]
    );

    const handleKeyDown = useCallback(
        (e: KeyboardEvent<HTMLInputElement>) => {
            if (["Enter", " ", ","].includes(e.key)) {
                e.preventDefault();
                addChip(e.currentTarget.value);
            }
            if (e.key === "Backspace" && !input && chips.length > 0) {
                setChips((prev) => prev.slice(0, -1));
            }
        },
        [addChip, chips.length, input, setChips]
    );

    return (
        <div className="flex items-start gap-2">
            <span className="text-xs text-muted-foreground w-8 pt-1.5 shrink-0">{label}</span>
            <div className="flex flex-wrap gap-1.5 flex-1 min-h-[28px] items-center">
                {chips.map((chip) => (
                    <Popover key={chip.id}>
                        <PopoverTrigger asChild>
                            <span
                                className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full border cursor-pointer ${chip.isValid
                                    ? "bg-primary/10 border-primary/20 text-primary"
                                    : "bg-destructive/10 border-destructive/20 text-destructive"
                                    }`}
                            >
                                {getChipDisplay(chip.email)}
                                <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); setChips((prev) => prev.filter((c) => c.id !== chip.id)); }}
                                    className="hover:bg-black/10 rounded-full p-0.5"
                                    aria-label={`Remove ${chip.email}`}
                                >
                                    <X className="w-2.5 h-2.5" />
                                </button>
                            </span>
                        </PopoverTrigger>
                        <PopoverContent className="w-56 p-3" side="bottom" align="start">
                            <div className="flex flex-col items-center gap-2">
                                <Avatar className="w-10 h-10">
                                    <AvatarFallback className="bg-pink-500 text-white">
                                        {getChipInitial(chip.email)}
                                    </AvatarFallback>
                                </Avatar>
                                <div className="text-center">
                                    {parseEmailChip(chip.email).name && (
                                        <p className="font-semibold text-xs">{parseEmailChip(chip.email).name}</p>
                                    )}
                                    <p className="text-[11px] text-muted-foreground">{parseEmailChip(chip.email).address}</p>
                                </div>
                            </div>
                        </PopoverContent>
                    </Popover>
                ))}
                <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    onBlur={() => addChip(input)}
                    placeholder={chips.length === 0 ? `${label} recipients...` : ""}
                    className="flex-1 min-w-[100px] outline-none bg-transparent text-xs"
                />
            </div>
        </div>
    );
}

// ─── Main component ──────────────────────────────────────────────────────────

interface InlineReplyBoxProps {
    /** Called when user clicks "pop out": opens a compose tab with what was written here */
    onPopOut?: (mode: ReplyMode, written: WrittenReply) => void;
}

/** The editor's content, read from inside it when the reply pops out. */
interface EditorSnapshot {
    html: string;
    /** Inline images still uploading. */
    pendingImages: number;
}

export default function InlineReplyBox({ onPopOut }: InlineReplyBoxProps) {
    const selectedMail = useMailStore((s) => s.selectedMail);
    const currAccount = useAppSelector((s) => s.accounts.currAccount);
    // The alias or shared mailbox the mail came to; the signed-in account otherwise.
    const replyFrom = useDefaultReplyFrom(selectedMail);

    const [displayName, setDisplayName] = useState(currAccount?.name || "");
    const [mode, setMode] = useState<ReplyMode | null>(null);
    const [toChips, setToChips] = useState<EmailChip[]>([]);
    const [ccChips, setCcChips] = useState<EmailChip[]>([]);
    const [subject, setSubject] = useState("");
    const [sending, setSending] = useState(false);
    /** Quoted original the editor opens with; a new value (reply ↔ forward) reloads it. */
    const [initialBody, setInitialBody] = useState("");
    /** Kept here (not in the editor) so a pop-out carries them to the compose tab. */
    const [attachments, setAttachments] = useState<AttachmentWithProgress[]>([]);
    const snapshotRef = useRef<(() => EditorSnapshot) | null>(null);

    // Fetch display_name from IDB settings on mount
    useEffect(() => {
        if (!currAccount?.email) return;
        airsendDB.getMultiNestedItem("settings", currAccount.email, [
            "settings.user.display_name",
        ]).then((res) => {
            const name = (res.value?.settings as any)?.user?.display_name;
            if (name) setDisplayName(name);
        });
    }, [currAccount?.email]);

    // Expand inline editor with pre-filled data
    const activate = useCallback(
        (m: ReplyMode) => {
            if (!selectedMail) return;
            const f = getDecryptedFields(selectedMail);

            setMode(m);
            setSubject(
                m === "forward"
                    ? (f.subject?.startsWith("Fwd:") ? f.subject : `Fwd: ${f.subject || ""}`)
                    : (f.subject?.startsWith("Re:") ? f.subject : `Re: ${f.subject || ""}`)
            );

            if (m === "forward") {
                setToChips([]);
            } else {
                // Use reply_to if available, otherwise fall back to from_email
                const replyAddress = f.replyTo || f.fromEmail;
                const to =
                    selectedMail.folder === "sent"
                        ? (f.recipients.length > 0 ? f.recipients : [f.recipient])
                        : [replyAddress];
                setToChips(
                    to.filter(Boolean).map((e) => ({
                        id: `init-${Date.now()}-${Math.random()}`,
                        email: e,
                        isValid: validateEmail(e),
                    }))
                );
            }
            setCcChips([]);

            setInitialBody(m === "forward" ? buildForwardBody(selectedMail, f) : buildReplyBody(selectedMail, f));
        },
        [selectedMail]
    );

    const handleDiscard = useCallback(() => {
        setMode(null);
        setToChips([]);
        setCcChips([]);
        setSubject("");
        setInitialBody("");
        setAttachments([]);
    }, []);

    /** Moves the reply to a compose tab with everything written here: recipients, subject, text, attachments. */
    const handlePopOut = useCallback(() => {
        if (!mode || !onPopOut) return handleDiscard();
        const snapshot = snapshotRef.current?.();
        if (attachments.some((a) => !a.uploaded) || (snapshot?.pendingImages ?? 0) > 0) {
            toast.error("Wait for the files to finish uploading");
            return;
        }
        onPopOut(mode, {
            to: toChips.map((c) => c.email),
            cc: ccChips.map((c) => c.email),
            subject,
            body: snapshot?.html ?? initialBody,
            attachments: attachments
                .filter((a) => a.uploaded && isServerAttachmentId(a.id))
                .map((a) => ({
                    file_id: a.id,
                    filename: a.serverName || a.file.name,
                    contentType: a.file.type,
                    size: a.file.size,
                })),
        });
        handleDiscard();
    }, [mode, onPopOut, handleDiscard, attachments, toChips, ccChips, subject, initialBody]);

    const handleSend = useCallback(async (content: SendContent) => {
        if (!selectedMail || !currAccount?.email) return;

        const toList = toChips.map((c) => c.email);
        const ccList = ccChips.map((c) => c.email);

        if (toList.length === 0) {
            toast.error("Please add at least one recipient");
            return;
        }

        // Block send if any recipient chip is invalid
        const hasInvalid = [...toChips, ...ccChips].some((c) => !c.isValid);
        if (hasInvalid) {
            toast.error("Please fix invalid email addresses before sending");
            return;
        }

        setSending(true);
        try {
            const { html } = content;
            const fromEmail = replyFrom?.email || currAccount.email;
            const fromName = replyFrom ? replyFrom.name : displayName;
            const from = fromName ? `${fromName} <${fromEmail}>` : fromEmail;
            // Build threading fields for reply/reply-all
            const isReply = mode === "reply" || mode === "reply-all";
            // In-Reply-To / References from the original's real headers (lib/mail/reply-threading)
            const threading = isReply ? await replyThreadingFor(selectedMail) : null;

            const payload: Record<string, any> = {
                from,
                to: toList,
                cc: ccList,
                bcc: [],
                subject: subject || "no subject",
                html,
                attachments: content.attachments,
                ...(content.inline.length ? { inline_attachments: content.inline } : {}),
                ...(threading ? {
                    inReplyTo: threading.inReplyTo,
                    references: threading.references,
                    thread_id: threading.thread_id,
                } : {}),
            };

            const res = await API.sendMailOG({
                payload,
                settings: {},
            });

            if (!res.data?.success) throw new Error(res.data?.message);

            // Store in sent
            const obj = {
                from: payload.from,
                to: payload.to,
                cc: payload.cc,
                bcc: [],
                subject: payload.subject,
                // In-app image addresses, so the local copy still shows them
                html: content.localHtml,
                attachments: content.attachments.length > 0,
                trackers_detected: 0,
                flags: ["\\Unseen", "\\Recent"],
                folder: "sent",
                from_email: payload.from,
                has_attachments: false,
                id: Date.now(),
                is_forwarded: mode === "forward",
                is_important: false,
                is_pinned: false,
                is_read: true,
                is_replied: mode === "reply" || mode === "reply-all",
                is_starred: false,
                message_id: res.data.result.message_id,
                priority: "normal",
                receipient: fromEmail,
                receipients: payload.to,
                thread_id: res.data.result.thread_id,
                timestamp: new Date().toString(),
                plain_text: content.text,
                uid: res.data.result.uid,
            };
            await airsendDB.addNestedItem("mails", res.data.result.message_id, obj as any);

            toast.success(mode === "forward" ? "Forwarded" : "Reply sent");
            handleDiscard();
        } catch (error: any) {
            if (error instanceof AxiosError && error.response?.data?.message === "Validation Error") {
                error.response.data.result?.forEach((msg: string) => toast.error(msg));
            } else {
                toast.error(error?.message || "Failed to send");
            }
        } finally {
            setSending(false);
        }
    }, [selectedMail, currAccount, replyFrom, displayName, toChips, ccChips, subject, mode, handleDiscard]);

    const recipients = useMemo(
        () => [...toChips, ...ccChips].filter((chip) => chip.isValid).map((chip) => chip.email),
        [toChips, ccChips]
    );

    if (!selectedMail) return null;

    // ── Collapsed state: action buttons ──────────────────────────
    if (!mode) {
        return (
            <div className="px-4 py-4 flex items-center gap-2">
                <Button
                    variant="outline"
                    size="sm"
                    className="rounded-full gap-2 text-xs h-9 px-4"
                    onClick={() => activate("reply")}
                >
                    <Reply className="h-3.5 w-3.5" />
                    Reply
                </Button>
                <Button
                    variant="outline"
                    size="sm"
                    className="rounded-full gap-2 text-xs h-9 px-4"
                    onClick={() => activate("forward")}
                >
                    <Forward className="h-3.5 w-3.5" />
                    Forward
                </Button>
            </div>
        );
    }

    // ── Expanded state: inline compose ───────────────────────────
    return (
        <div className="mx-4 mb-4 border rounded-xl bg-background shadow-sm" data-composer-root="">
            {/* Header bar */}
            <div className="flex items-center justify-between px-3 py-2 border-b">
                <span className="text-xs font-medium text-muted-foreground capitalize">
                    {mode === "reply-all" ? "Reply all" : mode}
                </span>
                <div className="flex items-center gap-1">
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handlePopOut}>
                                <ExternalLink className="h-3.5 w-3.5" />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>Pop out</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleDiscard}>
                                <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>Discard</TooltipContent>
                    </Tooltip>
                </div>
            </div>

            {/* Recipients */}
            <div className="px-3 py-2 space-y-1.5">
                <ChipInput label="To" chips={toChips} setChips={setToChips} />
                <ChipInput label="Cc" chips={ccChips} setChips={setCcChips} />
            </div>

            <Separator />

            {/* Editor */}
            <MailEditor
                key={`${selectedMail.message_id}-${mode}`}
                compact
                autoFocus
                autoSignature
                defaultValue={initialBody}
                placeholder="Write your reply…  Type / for blocks, @ to mention"
                height="120px"
                maxHeight="320px"
                accountEmail={currAccount?.email}
                attachments={attachments}
                setAttachments={setAttachments}
                tabId={`inline-${selectedMail.message_id}`}
                className="px-2 pb-1"
                footerElement={
                    <>
                        <ExternalRecipientsBanner
                            from={replyFrom?.email || currAccount?.email || ""}
                            account={currAccount?.email}
                            recipients={recipients}
                            className="mt-2"
                        />
                        <InlineReplyFooter mode={mode} sending={sending} onSwitch={(m) => activate(m)} onSend={handleSend} snapshotRef={snapshotRef} />
                    </>
                }
            />
        </div>
    );
}

interface SendContent {
    /** HTML to send: uploaded images as cid: references. */
    html: string;
    /** Those images, sent as inline parts. */
    inline: { file_id: string; cid: string }[];
    /** HTML for the local Sent copy (in-app image addresses). */
    localHtml: string;
    text: string;
    /** File ids of the normal attachments. */
    attachments: string[];
}

/** Send row of the inline reply: inside the editor, so it can read the message from it. */
function InlineReplyFooter({
    mode,
    sending,
    onSwitch,
    onSend,
    snapshotRef,
}: {
    mode: ReplyMode;
    sending: boolean;
    onSwitch: (mode: ReplyMode) => void;
    onSend: (content: SendContent) => void | Promise<void>;
    snapshotRef: React.MutableRefObject<(() => EditorSnapshot) | null>;
}) {
    const { getHTML, getSendContent, getPlainText, pendingImageUploads, attachments, submitRef } = useHtmlEditor();
    const rootRef = useRef<HTMLDivElement>(null);

    // The pop-out button sits outside the editor: it reads the content through this.
    useEffect(() => {
        snapshotRef.current = () => ({ html: getHTML(), pendingImages: pendingImageUploads() });
        return () => {
            snapshotRef.current = null;
        };
    }, [snapshotRef, getHTML, pendingImageUploads]);

    const send = useCallback(() => {
        if (attachments.some((a) => !a.uploaded) || pendingImageUploads() > 0) {
            toast.error("Wait for the files to finish uploading");
            return;
        }
        // Images in the text go as inline (cid:) parts; a file is never also a normal attachment.
        const { html, inline } = getSendContent();
        if (inline.length > 50) {
            toast.error("A message can carry at most 50 images in its text");
            return;
        }
        const inlineIds = new Set(inline.map((p) => p.file_id));
        void onSend({
            html,
            inline,
            localHtml: getHTML(),
            text: getPlainText(),
            attachments: attachments.filter((a) => a.uploaded && isServerAttachmentId(a.id) && !inlineIds.has(a.id.toLowerCase())).map((a) => a.id),
        });
    }, [attachments, getHTML, getSendContent, getPlainText, pendingImageUploads, onSend]);

    useEffect(() => {
        submitRef.current = send;
        return () => {
            submitRef.current = null;
        };
    }, [submitRef, send]);

    // Ctrl/Cmd+Enter from the recipient fields of this reply box.
    useEffect(() => {
        const root = rootRef.current?.closest("[data-composer-root]");
        if (!root) return;
        const onKeyDown = (e: Event) => {
            const ev = e as globalThis.KeyboardEvent;
            if (!(ev.ctrlKey || ev.metaKey) || ev.key !== "Enter" || ev.defaultPrevented) return;
            if ((ev.target as HTMLElement | null)?.closest(".ProseMirror")) return;
            ev.preventDefault();
            send();
        };
        root.addEventListener("keydown", onKeyDown);
        return () => root.removeEventListener("keydown", onKeyDown);
    }, [send]);

    return (
        <div ref={rootRef} className="flex items-center justify-between px-3 py-2">
            <div className="flex items-center gap-1">
                {mode !== "forward" ? (
                    <Button variant="ghost" size="sm" className="text-xs gap-1.5 h-7" onClick={() => onSwitch("forward")}>
                        <Forward className="h-3 w-3" /> Switch to forward
                    </Button>
                ) : (
                    <Button variant="ghost" size="sm" className="text-xs gap-1.5 h-7" onClick={() => onSwitch("reply")}>
                        <Reply className="h-3 w-3" /> Switch to reply
                    </Button>
                )}
            </div>
            <Button size="sm" className="gap-2 h-8 px-4 rounded-lg" onClick={send} disabled={sending} title={`Send (${formatShortcut("Mod-Enter")})`}>
                <Send className="h-3.5 w-3.5" />
                {sending ? "Sending..." : "Send"}
            </Button>
        </div>
    );
}
