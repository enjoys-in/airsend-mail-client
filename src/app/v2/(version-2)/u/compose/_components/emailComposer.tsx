"use client";

import React, { useState, useCallback, type KeyboardEvent, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ArrowLeft, Check, ChevronDown } from "lucide-react";
import { MailEditor } from "./mail-editor/mail-editor";
import ComposeFooter from "./ComposeFooter";
import { ExternalRecipientsBanner } from "./ExternalRecipientsBanner";
import RecipientChips, { avatarColor, parseEmailChip, type RecipientSuggestion } from "./RecipientChips";
import type { MailPriority } from "./ComposeFooter";
import { spaceEndsRecipient, splitRecipients } from "./recipient-split";
import { searchContacts, contactToRecipient } from "@/db/contacts";
import { forgetSuggested } from "@/lib/contacts/sync";
import { toast } from "sonner";
import { useAppSelector } from "@/store/hooks";
import { airsendDB } from "@/db";
import { useDraftAutoSave } from "@/lib/event-bridge/useDraftAutoSave";
import { useSettingsStore } from "@/store/settings";
import { useMailStore } from "@/store/mails";
import { pickFrom, useFromOptions, type FromOption } from "@/lib/mail/from-options";
import { COMPOSE_DEFAULT_FONT, COMPOSE_DEFAULT_FONT_SIZE } from "@/lib/mail/compose-fonts";
import { cn } from "@/lib/utils";
import { storedAttachment } from "./mail-editor/use-attachments";

interface EmailChip {
  id: string;
  email: string;
  isValid: boolean;
}

export interface ComposeInitialData {
  to?: string[];
  cc?: string[];
  bcc?: string[];
  subject?: string;
  body?: string;
  inReplyTo?: string;
  references?: string[];
  thread_id?: string;
  /** Addresses to send from, best first (a reply: the address the mail came in at); the first one offered wins */
  from?: string[];
  /** Server id of the draft being edited (e.g. a cancelled scheduled mail): auto-save updates it. */
  draftMessageId?: string;
  /** Uploads the server already holds for this draft (a cancelled scheduled mail): listed as attached. */
  attachments?: { file_id: string; filename: string; contentType: string; size: number }[];
  /** The draft's priority (a reopened draft); a new mail, reply or forward starts at normal. */
  priority?: MailPriority;
  /**
   * What the message held before the user wrote in it (a reply popped out of the inline reply box, which opens with
   * what was written there): auto-save compares against this, so the carried text is kept as a draft.
   */
  draftBaseline?: { to?: string[]; cc?: string[]; subject?: string; body?: string };
}

export interface EmailComposerProps {
  showHeader?: boolean;
  tabId?: number;
  initialData?: ComposeInitialData;
  className?: string;
  account?: { email: string; name: string };
  accountsList?: Array<{ email: string; name: string }>;
  onSend?: (payload: any) => Promise<void> | void;
  onDiscard?: () => Promise<void> | void;
  onClose?: () => void;
  defaultFont?: string;
  defaultFontSize?: string;
  footer?: React.ReactNode;
}

const NO_ADDRESSES: ReadonlySet<string> = new Set();

/** Previously used contacts of `account` that match `query` and are not already chips. */
function useContactSuggestions(
  account: string,
  query: string,
  chips: EmailChip[],
  enabled = true,
  /** Addresses just removed from the suggestions (lowercase): left out until the store says so too. */
  hidden: ReadonlySet<string> = NO_ADDRESSES
): RecipientSuggestion[] {
  const [found, setFound] = useState<RecipientSuggestion[]>([]);

  useEffect(() => {
    if (!enabled || !account) return setFound([]);
    let cancelled = false;
    searchContacts(account, query, 20)
      .then((rows) => {
        if (cancelled) return;
        setFound(
          rows.map((c) => ({ email: c.email, name: c.name, value: contactToRecipient(c) }))
        );
      })
      .catch(() => !cancelled && setFound([]));
    return () => {
      cancelled = true;
    };
  }, [account, query, enabled, hidden]);

  return React.useMemo(() => {
    const taken = new Set(chips.map((c) => parseEmailChip(c.email).address.toLowerCase()));
    return found
      .filter((s) => !taken.has(s.email.toLowerCase()) && !hidden.has(s.email.toLowerCase()))
      .slice(0, 8);
  }, [found, chips, hidden]);
}

export function EmailComposer({
  showHeader,
  tabId,
  initialData,
  className,
  account: explicitAccount,
  accountsList: explicitAccountsList,
  onSend,
  onDiscard,
  onClose,
  defaultFont: explicitDefaultFont,
  defaultFontSize: explicitDefaultFontSize,
  footer,
}: EmailComposerProps) {
  // Redux account fallback
  const reduxAccounts = useAppSelector((state) => state.accounts);
  const activeSharedMailbox = useMailStore((s) => s.activeSharedMailbox);
  const sharedMailboxes = useMailStore((s) => s.sharedMailboxes);
  const activeSharedItem = activeSharedMailbox
    ? sharedMailboxes.find((m) => m.owner_email.toLowerCase() === activeSharedMailbox.toLowerCase())
    : null;
  // Accounts, aliases and shared mailboxes the user may send as (lib/mail/from-options)
  const fromOptions = useFromOptions(explicitAccountsList);
  const initialCurrAccount = explicitAccount ?? (activeSharedItem
    ? { email: activeSharedItem.owner_email, name: reduxAccounts.currAccount?.name || activeSharedItem.name }
    : pickFrom(fromOptions, initialData?.from) ?? reduxAccounts.currAccount);

  // Settings font preferences
  const settingsComposing = useSettingsStore((s) => s.settings?.composing);
  // The same defaults Settings › Mail appearance shows (lib/mail/compose-fonts)
  const resolvedFont = explicitDefaultFont || settingsComposing?.default_font || COMPOSE_DEFAULT_FONT;
  const resolvedFontSize = explicitDefaultFontSize || `${Number(settingsComposing?.default_font_size) || COMPOSE_DEFAULT_FONT_SIZE}px`;

  // ─── Draft Auto-Save ───
  const baseline = initialData?.draftBaseline ?? initialData;
  const {
    update: updateDraft,
    discard: discardDraft,
  } = useDraftAutoSave({
    existingMessageId: initialData?.draftMessageId,
    initialData: {
      from: explicitAccount?.email || initialCurrAccount?.email,
      to: baseline?.to,
      cc: baseline?.cc,
      bcc: initialData?.draftBaseline ? [] : initialData?.bcc,
      subject: baseline?.subject,
      html: baseline?.body,
      priority: initialData?.priority ?? "normal",
    },
  });

  // Kept with the draft (auto-save) and sent with the mail; the picker is in the footer
  const [priority, setPriority] = useState<MailPriority>(initialData?.priority ?? "normal");

  const [selectedAccount, setSelectedAccount] = useState({
    email: initialCurrAccount?.email || "",
    name: initialCurrAccount?.name || "",
  });

  // Follow the default From (aliases and shared mailboxes load after the composer opens) until the user picks one
  const fromPickedRef = useRef(false);
  useEffect(() => {
    if (fromPickedRef.current || !initialCurrAccount?.email || initialCurrAccount.email === selectedAccount.email) return;
    setSelectedAccount({
      email: initialCurrAccount.email,
      name: initialCurrAccount.name || "",
    });
  }, [initialCurrAccount?.email, initialCurrAccount?.name, selectedAccount.email]);
  const pickFromOption = (option: FromOption) => {
    fromPickedRef.current = true;
    setSelectedAccount({ email: option.email, name: option.name });
  };

  const makeChips = (emails: string[] | undefined): EmailChip[] =>
    (emails || []).map((e, i) => ({
      id: `init-${Date.now()}-${i}-${Math.random()}`,
      email: e,
      isValid: validateEmail(e),
    }));

  const [toChips, setToChips] = useState<EmailChip[]>(() => makeChips(initialData?.to));
  const [ccChips, setCcChips] = useState<EmailChip[]>(() => makeChips(initialData?.cc));
  const [bccChips, setBccChips] = useState<EmailChip[]>(() => makeChips(initialData?.bcc));

  const [toInput, setToInput] = useState("");
  const [ccInput, setCcInput] = useState("");
  const [bccInput, setBccInput] = useState("");

  const [subject, setSubject] = useState(initialData?.subject || "");
  const [body, setBody] = useState(initialData?.body || "");

  const [showCc, setShowCc] = useState((initialData?.cc?.length ?? 0) > 0);
  const [showBcc, setShowBcc] = useState((initialData?.bcc?.length ?? 0) > 0);
  const [attachments, setAttachments] = useState<any[]>(() => (initialData?.attachments ?? []).map(storedAttachment));

  const [removedSuggestions, setRemovedSuggestions] = useState<ReadonlySet<string>>(NO_ADDRESSES);
  const toSuggestions = useContactSuggestions(selectedAccount.email, toInput, toChips, true, removedSuggestions);
  const ccSuggestions = useContactSuggestions(selectedAccount.email, ccInput, ccChips, showCc, removedSuggestions);
  const bccSuggestions = useContactSuggestions(selectedAccount.email, bccInput, bccChips, showBcc, removedSuggestions);

  /** The ✕ of a suggestion: no longer suggested, and its collected card is deleted on the server. */
  const removeSuggestion = useCallback(
    (email: string) => {
      // Gone from the list at once (a new set also reads the store again, which fills the freed place).
      setRemovedSuggestions((now) => new Set(now).add(email.toLowerCase()));
      forgetSuggested(selectedAccount.email, email)
        .catch((error) => {
          console.warn("forgetSuggested error:", error);
          toast.error("Couldn't remove it from your collected contacts.");
        })
        .finally(() => setRemovedSuggestions((now) => new Set(now)));
    },
    [selectedAccount.email]
  );

  /** Puts the cursor in a field that is shown on this render (the Cc / Bcc row opened by its toggle). */
  const focusSoon = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus());

  function validateEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const namedEmailRegex = /^.+<([^\s@]+@[^\s@]+\.[^\s@]+)>$/;
    return emailRegex.test(email) || namedEmailRegex.test(email);
  }

  /** Adds what was typed or pasted as chips: one per recipient (recipient-split), none twice in the field. */
  const addChip = useCallback((text: string, type: "to" | "cc" | "bcc") => {
    const emails = splitRecipients(text);
    if (emails.length === 0) return;

    const append = (prev: EmailChip[]) => {
      const seen = new Set(prev.map((chip) => parseEmailChip(chip.email).address.toLowerCase()));
      const added: EmailChip[] = [];
      for (const email of emails) {
        const key = parseEmailChip(email).address.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        added.push({
          id: `${type}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          email,
          isValid: validateEmail(email),
        });
      }
      return added.length ? [...prev, ...added] : prev;
    };

    switch (type) {
      case "to":
        setToChips(append);
        setToInput("");
        break;
      case "cc":
        setCcChips(append);
        setCcInput("");
        break;
      case "bcc":
        setBccChips(append);
        setBccInput("");
        break;
    }
  }, []);

  const removeChip = useCallback((chipId: string, type: "to" | "cc" | "bcc") => {
    switch (type) {
      case "to":
        setToChips((prev) => prev.filter((chip) => chip.id !== chipId));
        break;
      case "cc":
        setCcChips((prev) => prev.filter((chip) => chip.id !== chipId));
        break;
      case "bcc":
        setBccChips((prev) => prev.filter((chip) => chip.id !== chipId));
        break;
    }
  }, []);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>, type: "to" | "cc" | "bcc") => {
      const input = e.currentTarget.value;

      // A space ends an address but not a name ("John Doe <john@x.com>" can be typed)
      if (e.key === "Enter" || e.key === "," || e.key === ";" || (e.key === " " && spaceEndsRecipient(input))) {
        e.preventDefault();
        if (input.trim()) {
          addChip(input, type);
        }
      } else if (e.key === "Backspace" && !input) {
        switch (type) {
          case "to":
            if (toChips.length > 0) setToChips((prev) => prev.slice(0, -1));
            break;
          case "cc":
            if (ccChips.length > 0) setCcChips((prev) => prev.slice(0, -1));
            break;
          case "bcc":
            if (bccChips.length > 0) setBccChips((prev) => prev.slice(0, -1));
            break;
        }
      }
    },
    [toChips.length, ccChips.length, bccChips.length, addChip]
  );

  const handleBlur = useCallback(
    (input: string, type: "to" | "cc" | "bcc") => {
      if (input.trim()) {
        addChip(input, type);
      }
    },
    [addChip]
  );

  useEffect(() => {
    if (!selectedAccount?.email) return;
    airsendDB
      .getMultiNestedItem("settings", selectedAccount.email, ["settings.user.display_name"])
      .then((res) => {
        if (res.value?.settings) {
          setSelectedAccount((prev) => ({
            email: prev.email,
            name:
              (res.value?.settings as any)?.user?.display_name ||
              prev.name ||
              "",
          }));
        }
      })
      .catch((e) => console.warn("Could not fetch user display name:", e));
  }, [selectedAccount?.email]);

  // ─── Push field changes to draft auto-save ───
  const draftUpdateTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (draftUpdateTimer.current) clearTimeout(draftUpdateTimer.current);
    draftUpdateTimer.current = setTimeout(() => {
      updateDraft({
        from: selectedAccount?.email,
        to: toChips.map((c) => c.email),
        cc: ccChips.map((c) => c.email),
        bcc: bccChips.map((c) => c.email),
        subject,
        html: body,
        priority,
      });
    }, 400);
    return () => {
      if (draftUpdateTimer.current) clearTimeout(draftUpdateTimer.current);
    };
  }, [toChips, ccChips, bccChips, subject, body, priority, selectedAccount?.email, updateDraft]);

  const recipients = React.useMemo(
    () => [...toChips, ...ccChips, ...bccChips].filter((chip) => chip.isValid).map((chip) => chip.email),
    [toChips, ccChips, bccChips]
  );

  const fromInitial = (selectedAccount.name || selectedAccount.email || "U").charAt(0).toUpperCase();

  const fromPill = (
    <span className="flex min-w-0 items-center gap-2 rounded-full border border-border/80 bg-muted/50 py-0.5 pl-0.5 pr-2.5 text-xs font-medium transition-colors hover:bg-muted/80 shadow-xs">
      <span
        className={cn(
          "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-white shadow-xs",
          avatarColor(selectedAccount.email || "default")
        )}
      >
        {fromInitial}
      </span>
      <span className="truncate max-w-[200px] text-foreground font-medium">
        {selectedAccount.name || selectedAccount.email}
      </span>
      {selectedAccount.name && selectedAccount.email && (
        <span className="truncate text-muted-foreground/75 text-[11px] hidden sm:inline">
          {`<${selectedAccount.email}>`}
        </span>
      )}
    </span>
  );

  const toggleClass = (active: boolean) =>
    cn(
      "h-6 rounded-md px-2 text-xs font-medium transition-all duration-150",
      active
        ? "bg-primary/15 text-primary border border-primary/25 font-semibold"
        : "text-muted-foreground/80 hover:text-foreground hover:bg-muted/60"
    );

  const handleDiscardDraft = async () => {
    await discardDraft();
    if (onDiscard) await onDiscard();
  };

  return (
    <div
      data-composer-root=""
      className={cn(
        "w-full h-full flex flex-col bg-background text-foreground transition-colors overflow-hidden",
        className
      )}
    >
      {showHeader && (
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-border/70 shrink-0 bg-card/60 backdrop-blur-xs">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground"
              onClick={onClose}
            >
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <h1 className="text-sm font-semibold tracking-tight text-foreground">
              New Message
            </h1>
          </div>
        </div>
      )}

      {/* Recipient and Subject Fields */}
      <div className="shrink-0 px-2 pt-2">
        <div className="overflow-hidden rounded-xl border border-border/80 bg-card/40 shadow-xs">
          {/* From Field */}
          <div className="flex items-center gap-3 px-3.5 py-1.5 border-b border-border/50">
            <span className="w-12 shrink-0 text-xs font-medium text-muted-foreground/80 select-none tracking-tight">
              From
            </span>

            {!activeSharedItem && fromOptions.length > 0 ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-auto min-w-0 flex-1 justify-start gap-1.5 rounded-full p-0 shadow-none hover:bg-transparent focus-visible:ring-0"
                  >
                    {fromPill}
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground/70" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="start" className="w-72 p-1.5 rounded-xl shadow-lg border-border">
                  {fromOptions.map((account) => (
                    <DropdownMenuItem
                      key={account.email}
                      onClick={() => pickFromOption(account)}
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg p-2 text-xs"
                    >
                      <Avatar className="h-7 w-7">
                        <AvatarFallback
                          className={cn(
                            "text-xs font-semibold text-white",
                            avatarColor(account.email)
                          )}
                        >
                          {(account.name || account.email || "?").charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-xs font-medium text-foreground">
                          {account.name || account.email}
                        </span>
                        <span className="truncate text-[11px] text-muted-foreground">
                          {account.email}
                          {account.kind !== "account" && (account.kind === "shared" ? " · shared mailbox" : " · alias")}
                        </span>
                      </div>
                      {account.email === selectedAccount.email && (
                        <Check className="h-4 w-4 shrink-0 text-primary" />
                      )}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <div className="flex min-w-0 flex-1 items-center">{fromPill}</div>
            )}

            <div className="flex shrink-0 items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  if (!showCc) focusSoon("cc-recipients-input");
                  setShowCc(!showCc);
                }}
                className={toggleClass(showCc)}
              >
                Cc
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  if (!showBcc) focusSoon("bcc-recipients-input");
                  setShowBcc(!showBcc);
                }}
                className={toggleClass(showBcc)}
              >
                Bcc
              </Button>
            </div>
          </div>

          {/* To Field */}
          <RecipientChips
            label="To"
            type="to"
            inputId="to-input"
            placeholder="Add recipients"
            chips={toChips}
            inputValue={toInput}
            setInputValue={setToInput}
            removeChip={removeChip}
            handleKeyDown={handleKeyDown}
            handleBlur={handleBlur}
            suggestions={toSuggestions}
            onSelectSuggestion={addChip}
            onRemoveSuggestion={removeSuggestion}
          />

          {/* Cc Field */}
          {showCc && (
            <RecipientChips
              label="Cc"
              type="cc"
              placeholder="Add Cc recipients"
              chips={ccChips}
              inputValue={ccInput}
              setInputValue={setCcInput}
              removeChip={removeChip}
              handleKeyDown={handleKeyDown}
              handleBlur={handleBlur}
              suggestions={ccSuggestions}
              onSelectSuggestion={addChip}
              onRemoveSuggestion={removeSuggestion}
            />
          )}

          {/* Bcc Field */}
          {showBcc && (
            <RecipientChips
              label="Bcc"
              type="bcc"
              placeholder="Add Bcc recipients"
              chips={bccChips}
              inputValue={bccInput}
              setInputValue={setBccInput}
              removeChip={removeChip}
              handleKeyDown={handleKeyDown}
              handleBlur={handleBlur}
              suggestions={bccSuggestions}
              onSelectSuggestion={addChip}
              onRemoveSuggestion={removeSuggestion}
            />
          )}

          {/* Subject Field */}
          <div className="flex items-center gap-3 px-3.5 py-1.5 transition-colors focus-within:bg-muted/20">
            <label
              htmlFor="subject-input"
              className="w-12 shrink-0 text-xs font-medium text-muted-foreground/80 select-none tracking-tight"
            >
              Subject
            </label>
            <input
              id="subject-input"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="What is this email about?"
              className="h-7 flex-1 min-w-0 bg-transparent text-xs sm:text-sm font-medium text-foreground placeholder:font-normal placeholder:text-muted-foreground/60 outline-none"
            />
          </div>
        </div>
      </div>

      {/* Rich Text Editor Body */}
      <div className="flex-1 min-h-0 flex flex-col px-2 pb-2 pt-2">
        <MailEditor
          fontFamily={resolvedFont}
          fontSize={resolvedFontSize}
          accountEmail={selectedAccount.email}
          attachments={attachments}
          setAttachments={setAttachments}
          onChange={(html) => setBody(html)}
          tabId={tabId}
          autoSignature
          onMention={(contact) => {
            // @mentioning someone copies them in, unless they already receive the mail.
            const address = contact.id.toLowerCase();
            const already = [...toChips, ...ccChips, ...bccChips].some((c) => parseEmailChip(c.email).address.toLowerCase() === address);
            if (already) return;
            addChip(contact.label && contact.label !== contact.id ? `${contact.label} <${contact.id}>` : contact.id, "cc");
            setShowCc(true);
          }}
          footerElement={
            <>
            <ExternalRecipientsBanner
              from={selectedAccount.email}
              account={reduxAccounts.currAccount?.email}
              recipients={recipients}
              className="mt-2"
            />
            {footer ?? (
              <ComposeFooter
                accountEmail={selectedAccount.email}
                onDiscardDraft={handleDiscardDraft}
                onSendCustom={onSend}
                priority={priority}
                onPriorityChange={setPriority}
                onSubjectChange={setSubject}
                data={{
                  from: `${selectedAccount?.name} <${selectedAccount.email}>`,
                  to: toChips.map((chip) => chip.email),
                  cc: ccChips.map((chip) => chip.email),
                  bcc: bccChips.map((chip) => chip.email),
                  subject,
                  html: body,
                  attachments,
                  ...(initialData?.inReplyTo ? { inReplyTo: initialData.inReplyTo } : {}),
                  ...(initialData?.references ? { references: initialData.references } : {}),
                  ...(initialData?.thread_id ? { thread_id: initialData.thread_id } : {}),
                }}
              />
            )}
            </>
          }
          defaultValue={initialData?.body || ""}
        />
      </div>
    </div>
  );
}

export default EmailComposer;
