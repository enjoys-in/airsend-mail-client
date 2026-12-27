"use client";

import { useEffect, useMemo, useState } from "react";
import { Building2, X } from "lucide-react";
import { notInContacts } from "@/db/contacts";
import { externalRecipients } from "@/lib/mail/editor/send-checks";
import { cn } from "@/lib/utils";
import { useAppSelector } from "@/store/hooks";

interface ExternalRecipientsBannerProps {
  /** The address the message goes out from. */
  from: string;
  /** The signed-in account, when `from` may be one of its aliases or a shared mailbox. */
  account?: string;
  /** To, Cc and Bcc: "a@b.c" or "Name <a@b.c>". */
  recipients: string[];
  className?: string;
}

/**
 * Warns while writing that someone outside the organisation, whom the user has neither saved nor written to, gets the
 * message. Closing it hides it for these people; another such recipient brings it back.
 */
export function ExternalRecipientsBanner({ from, account, recipients, className }: ExternalRecipientsBannerProps) {
  const orgDomains = useAppSelector((state) => state.accounts.domains);
  const external = useMemo(() => externalRecipients(recipients, from, orgDomains), [recipients, from, orgDomains]);
  const key = external.join(",");
  const [checked, setChecked] = useState<{ key: string; unknown: string[] }>({ key: "", unknown: [] });
  const [closedFor, setClosedFor] = useState<string[]>([]);

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    notInContacts([from, account ?? ""], key.split(",")).then((unknown) => {
      if (!cancelled) setChecked({ key, unknown });
    });
    return () => {
      cancelled = true;
    };
  }, [key, from, account]);

  // While a changed list is being checked, those already known to be strangers stay
  const unknown = checked.unknown.filter((email) => external.includes(email));
  if (unknown.every((email) => closedFor.includes(email))) return null;

  return (
    <div
      role="status"
      className={cn("flex shrink-0 items-center gap-3 rounded-lg bg-amber-400 px-3.5 py-2 text-xs text-neutral-900 sm:text-[13px]", className)}
    >
      <span className="relative shrink-0" aria-hidden="true">
        <Building2 className="h-4 w-4" />
        <span className="absolute left-1/2 top-1/2 h-px w-5 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-neutral-900" />
      </span>
      <p className="min-w-0 flex-1 leading-snug" title={unknown.join(", ")}>
        <strong className="font-bold">Be cautious about sharing sensitive information.</strong>{" "}
        {unknown.length === 1 ? (
          <>
            <span className="break-all">{unknown[0]}</span>{" is outside your organisation and isn't in your contacts."}
          </>
        ) : (
          "Some recipients are outside your organisation and aren't in your contacts."
        )}
      </p>
      <button
        type="button"
        onClick={() => setClosedFor((prev) => [...new Set([...prev, ...unknown])])}
        title="Close"
        aria-label="Close this warning"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full hover:bg-black/10"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
