"use client";

import { useEffect, useSyncExternalStore } from "react";
import { AlertTriangle, Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { linkConfirm, misleadingHost, openInNewTab } from "@/lib/mail/link-confirm";

/**
 * Asks before a link in a mail opens ("Confirm external link URLs" in settings): lib/mail/confirm-links asks through
 * lib/mail/link-confirm. The link opens in a new tab, so the mail stays open here. Mounted once, in the v2 layout.
 */
export default function LinkConfirmDialog() {
  useEffect(() => linkConfirm.host(), []);
  const link = useSyncExternalStore(linkConfirm.subscribe, linkConfirm.get, () => null);

  let host = "";
  try {
    host = link ? new URL(link.href).hostname : "";
  } catch {
    host = "";
  }
  const shownHost = link ? misleadingHost(link.text, link.href) : null;

  const open = () => {
    if (link) openInNewTab(link.href);
    linkConfirm.close();
  };
  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.href);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy the link");
    }
    linkConfirm.close();
  };

  return (
    <AlertDialog open={!!link} onOpenChange={(next) => !next && linkConfirm.close()}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <ExternalLink className="h-4 w-4 text-muted-foreground" aria-hidden />
            Open this link in a new tab?
          </AlertDialogTitle>
          <AlertDialogDescription>
            It opens <span className="font-semibold text-foreground">{host || "a website"}</span>. This mail stays open here.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="max-h-28 overflow-y-auto rounded-md border border-border bg-muted/40 px-3 py-2 font-mono text-xs break-all text-foreground">
          {link?.href}
        </div>

        {shownHost && (
          <div role="alert" className="flex gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>
              The mail shows <span className="font-semibold">{shownHost}</span>, but the link goes to{" "}
              <span className="font-semibold">{host}</span>. Open it only if you trust the sender.
            </span>
          </div>
        )}

        <AlertDialogFooter className="gap-2 sm:gap-2">
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <Button type="button" variant="outline" onClick={copy}>
            <Copy className="mr-1.5 h-3.5 w-3.5" aria-hidden />
            Copy link
          </Button>
          <Button type="button" onClick={open} autoFocus>
            <ExternalLink className="mr-1.5 h-3.5 w-3.5" aria-hidden />
            Open in new tab
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
