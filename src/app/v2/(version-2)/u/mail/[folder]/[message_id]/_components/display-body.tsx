"use client";

import { Button } from "@/components/ui/button";
import { Fragment, useEffect, useRef } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useRouter } from "next/navigation";
import { Separator } from "@/components/ui/separator";
import { MailData } from "@/lib/types/mail.interface";
import { ApiResponse } from "@/lib/types";
import { API } from "@/lib/api/handler";
import { AxiosResponse } from "axios";
import { useMailStore } from "@/store/mails";
import { airsendDB } from "@/db";
import { useAppSelector } from "@/store/hooks";
import InlineReplyBox from "./inline-reply-box";
import { type ReplyMode, type WrittenReply } from "./use-mail-actions";
import { openComposeFor } from "./use-mail-actions";
import Conversation from "./conversation";

export const MailDisplay = ({
  folder,
  message_id,
  children,
}: {
  folder: string;
  message_id: string;
  children: React.ReactNode;
}) => {
  const router = useRouter();
  const currAccount = useAppSelector((state) => state.accounts.currAccount);
  // Granular selectors instead of subscribing to the whole mail store
  const storedMail = useMailStore((s) => s.selectedMail);
  const setSelectedMail = useMailStore((s) => s.setSelectedMail);
  const setLoading = useMailStore((s) => s.setLoading);
  // Ignore a selectedMail that belongs to a different message
  const selectedMail =
    storedMail && storedMail.message_id === message_id ? storedMail : null;

  const fetchMailBodyFromCache = async () => {
    await airsendDB.getMailIn(useMailStore.getState().activeSharedMailbox, message_id as string).then((item) => {
      if (!item) {
        setLoading(true);
        fetchMailBody();
        return;
      }
      if (item.is_read) {
        setLoading(false);
        setSelectedMail(item as any);
        return;
      }
    });
  };
  const fetchMailBody = async () => {
    try {
      const { data } = (await API.getSingleMailData(
        message_id
      )) as AxiosResponse<ApiResponse<MailData>>;
      if (!data.success) {
        throw new Error(data.message);
      }
    } catch (error) {
    } finally {
      // Always clear — a failed fetch left `loading` stuck at true, so the
      // mail list showed a skeleton forever after navigating back.
      setLoading(false);
    }
  };

  /** Pop-out: the inline reply as a compose tab, with what was written and the reply's threading (In-Reply-To, References, thread). */
  const handlePopOut = (mode: ReplyMode, written: WrittenReply) => {
    if (selectedMail) openComposeFor(selectedMail, mode, written);
  };

  useEffect(() => {
    if (!selectedMail) {
      fetchMailBody();
    } else {
      fetchMailBodyFromCache();
    }
  }, []);

  return (
    <Fragment>
      <Separator />
      <ScrollArea className="flex-1 flex flex-col overflow-auto border-t border-gray-300 dark:border-gray-800">
        {/* The opened mail with the rest of its conversation */}
        {storedMail && <Conversation message_id={message_id}>{children}</Conversation>}
      </ScrollArea>

      {/* Gmail-style inline reply / forward box — fixed at bottom, outside scroll */}
      <InlineReplyBox onPopOut={handlePopOut} />
    </Fragment>
  );
};
