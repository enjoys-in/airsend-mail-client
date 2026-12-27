"use client"
import React, { useState } from 'react'
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { RefreshCw, } from 'lucide-react';
import { CustomEventKey, useCustomEvent } from '@/hooks/use-custom-event';
import { useAppSelector } from '@/store/hooks';
import { syncAllMail } from '@/db/mailbox-sync';

/**
 * Sync all, in the header: every folder list and count (own and shared mailboxes), and the mails of the
 * folder on screen. Other folders whose counts changed load again when they are opened.
 */
export const SyncAllButton = () => {
  const { emit } = useCustomEvent(CustomEventKey.SyncMail);
  const account = useAppSelector((s) => s.accounts.currAccount);
  const [syncing, setSyncing] = useState(false);
  const onSyncAll = async () => {
    if (!account?.email || syncing) return;
    setSyncing(true);
    try {
      const ok = await syncAllMail(account.email, { guest: account.account_origin === "guest" });
      if (!ok) toast.error("Couldn't sync all mailboxes. Try again.");
    } catch {
      toast.error("Couldn't sync all mailboxes. Try again.");
    } finally {
      // After the lists: the folder on screen may just have been marked for reloading
      emit();
      setSyncing(false);
    }
  };
  return (
    <Tooltip delayDuration={100}>
      <TooltipTrigger asChild>
        <Button
          onClick={onSyncAll}
          disabled={syncing}
          aria-label="Sync all mail"
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground hover:bg-accent transition-colors duration-150"
        >
          <RefreshCw className={cn("h-4 w-4", syncing && "animate-spin")} />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="text-xs">Sync all mail</TooltipContent>
    </Tooltip>
  )
}
