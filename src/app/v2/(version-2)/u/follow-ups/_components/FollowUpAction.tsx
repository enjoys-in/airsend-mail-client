"use client";

// ============================================================================
// "Remind me if no reply" on an opened mail in Sent: sets a follow-up on it
// (POST /follow-ups), or changes the one it has. Lit while one is waiting.
// ============================================================================

import React, { useState } from "react";
import { BellRing } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useFollowUps } from "@/hooks/use-mail-tools";
import { autoMessageHtml, autoMessageText, createFollowUp, followUpTime, refreshFollowUps, updateFollowUp } from "@/lib/api/follow-ups";
import { FollowUpDialog, followUpWhen, toLocalInput } from "./follow-up-fields";

const bare = (id: string) => id.replace(/^<|>$/g, "").trim().toLowerCase();

export function FollowUpAction({ messageId, to, cc }: { messageId: string; to: string[]; cc: string[] }) {
  const { available, active } = useFollowUps({ staleTime: 60_000 });
  const [open, setOpen] = useState(false);
  if (!available) return null;

  const current = active.find((f) => bare(f.message_id) === bare(messageId) || bare(f.header_id) === bare(messageId));
  const label = current ? `Reminder: ${followUpTime(current.remind_at)}` : "Remind me if no reply";

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className={cn("h-8 w-8 flex-shrink-0", current && "text-primary bg-primary/10")}
            onClick={() => setOpen(true)}
          >
            <BellRing className="h-4 w-4" />
            <span className="sr-only">{label}</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>

      <FollowUpDialog
        open={open}
        onOpenChange={setOpen}
        title={current ? "Change the reminder" : "Remind me if no reply"}
        description={
          current
            ? `It reminds you ${followUpTime(current.remind_at)} if nobody replied.`
            : "If nobody replies to this mail in time, you get a reminder."
        }
        submitLabel={current ? "Save" : "Set reminder"}
        initial={
          current
            ? { choice: { kind: "at", at: toLocalInput(new Date(current.remind_at)) }, auto: !!current.auto_message, autoText: autoMessageText(current.auto_message) }
            : undefined
        }
        // Changing one: its recipients were chosen when it was set
        recipients={current ? undefined : { to, cc }}
        sendsTo={current ? [...current.to, ...current.cc] : undefined}
        onSubmit={async (value, autoTo) => {
          const when = followUpWhen(value.choice)!;
          const html = value.auto ? autoMessageHtml(value.autoText) : "";
          if (current) {
            await updateFollowUp(current.id, { ...when, auto_message: html });
            toast.success("Reminder changed");
          } else {
            await createFollowUp({ message_id: messageId, ...when, ...(html && autoTo ? { auto_message: html, to: autoTo.to, cc: autoTo.cc } : {}) });
            toast.success("You'll get a reminder if nobody replies.");
          }
          void refreshFollowUps();
        }}
      />
    </>
  );
}
