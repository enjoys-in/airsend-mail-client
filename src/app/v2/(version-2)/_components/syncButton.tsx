"use client"
import React from 'react'
import { Button } from "@/components/ui/button";
import { RefreshCw, } from 'lucide-react';
import { CustomEventKey, useCustomEvent } from '@/hooks/use-custom-event';
import { useAppSelector } from '@/store/hooks';
import { syncMailboxLists } from '@/db/mailbox-sync';

/** Sync: the folder on screen, and (mail Sync) the account's folder lists, from the API into IndexedDB. */
export const SyncButton = ({ event = CustomEventKey.SyncMail }: { event?: CustomEventKey }) => {
  const { emit } = useCustomEvent(event ?? CustomEventKey.SyncMail);
  const account = useAppSelector((s) => s.accounts.currAccount);
  const onSync = () => {
    emit();
    if (event === CustomEventKey.SyncMail && account?.email) {
      void syncMailboxLists(account.email, { guest: account.account_origin === "guest" });
    }
  };
  return (
    <Button onClick={onSync} title="Sync" variant="ghost" size="sm" className="text-white hover:bg-neutral-600 rounded-full">
      <RefreshCw className="w-5 h-5" />
    </Button>
  )
}

