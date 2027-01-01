"use client";

import React, { useEffect, useState } from "react";
import moment from "moment";
import { ChevronDown, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { loadRawMail } from "@/lib/mail/load-raw-mail";
import { headerAddresses, mailedByDomain, mailingList, nameAndAddress, replyToAddresses, returnPathAddress } from "@/lib/mail/header-fields";
import { cn } from "@/lib/utils";

type RawFields = { mailedBy: string | null; returnPath: string | null; replyTo: string[]; to: string[]; cc: string[]; list: string | null };

/**
 * One message's details under its own chevron (from, reply-to, to, cc, date, subject, mailing list, return-path,
 * mailed-by, security), for each message of a conversation. The raw mail's headers load when the chevron is first opened
 * (lib/mail/load-raw-mail, cached), so a long conversation fetches nothing up front.
 */
export function MessageDetails({
  messageId,
  from,
  to,
  subject,
  date,
  inSent,
  className,
}: {
  messageId: string;
  /** "Name <address>" or an address */
  from: string;
  /** The recipients the list knows, shown until the raw headers are in */
  to: string[];
  subject: string;
  date: string | Date | undefined | null;
  /** Mail you sent: no reply-to line */
  inSent: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [raw, setRaw] = useState<RawFields | null>(null);

  useEffect(() => {
    if (!open || raw) return;
    let cancelled = false;
    loadRawMail(messageId)
      .then((mail) => {
        if (!cancelled) setRaw({
          mailedBy: mailedByDomain(mail), returnPath: returnPathAddress(mail), replyTo: replyToAddresses(mail),
          to: headerAddresses(mail, "to"), cc: headerAddresses(mail, "cc"), list: mailingList(mail),
        });
      })
      .catch(() => { if (!cancelled) setRaw({ mailedBy: null, returnPath: null, replyTo: [], to: [], cc: [], list: null }); });
    return () => { cancelled = true; };
  }, [open, raw, messageId]);

  const sender = nameAndAddress(from);
  const toShown = raw?.to.length ? raw.to : to;
  const replyTo = raw?.replyTo.length ? raw.replyTo.join(", ") : null;

  return (
    <Tooltip>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <TooltipTrigger asChild>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label="Show details"
              className={cn("h-5 w-5 shrink-0", className)}
              // The row around it opens and closes the message: the chevron only opens its details
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
            >
              <ChevronDown size={12} />
            </Button>
          </TooltipTrigger>
        </PopoverTrigger>
        <PopoverContent
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={12}
          className="w-auto min-w-[280px] max-w-[min(450px,calc(100vw-24px))] p-3 overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm min-w-0">
            <div className="text-right text-muted-foreground">from:</div>
            <div className="truncate">
              {sender.name && <strong>{sender.name} </strong>}
              <span className={sender.name ? "text-muted-foreground" : "font-semibold"}>
                {sender.name ? `<${sender.address}>` : sender.address}
              </span>
            </div>

            {!inSent && replyTo && (
              <>
                <div className="text-right text-muted-foreground">reply-to:</div>
                <div className="break-all">{replyTo}</div>
              </>
            )}

            <div className="text-right text-muted-foreground">to:</div>
            <div className="max-h-32 overflow-y-auto break-all">{toShown.join(", ")}</div>

            {!!raw?.cc.length && (
              <>
                <div className="text-right text-muted-foreground">cc:</div>
                <div className="max-h-32 overflow-y-auto break-all">{raw.cc.join(", ")}</div>
              </>
            )}

            <div className="text-right text-muted-foreground">date:</div>
            <div>{date ? moment(date).format("lll") : ""}</div>

            <div className="text-right text-muted-foreground">subject:</div>
            <div className="line-clamp-2 break-all">{subject}</div>

            {raw?.list && (
              <>
                <div className="text-right text-muted-foreground">mailing list:</div>
                <div className="break-all">{raw.list}</div>
              </>
            )}

            {raw?.returnPath && (
              <>
                <div className="text-right text-muted-foreground">return-path:</div>
                <div className="break-all">{raw.returnPath}</div>
              </>
            )}

            {raw?.mailedBy && (
              <>
                <div className="text-right text-muted-foreground">mailed-by:</div>
                <div className="truncate">{raw.mailedBy}</div>
              </>
            )}

            <div className="text-right text-muted-foreground">security:</div>
            <div className="flex items-center gap-1">
              <Lock size={10} />
              Standard encryption (TLS)
            </div>
          </div>
        </PopoverContent>
      </Popover>
      <TooltipContent>Show details</TooltipContent>
    </Tooltip>
  );
}
