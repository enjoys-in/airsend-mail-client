"use client";

import React from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { uploadManager } from "@/lib/upload/queue";
import { useUploads } from "@/lib/upload/queue/use-uploads";
import { bytesText } from "@/lib/upload/queue/format";
import { UploadPanel } from "./UploadPanel";

// ---------------------------------------------------------------------------
// The upload queue's place in the app, mounted once in the app layout (outside every section, so navigating never
// stops an upload): the floating panel, "N uploads didn't finish" after a reload, the question before sign-out / clear
// data while uploads run, and the browser's own "leave site?" prompt.
// ---------------------------------------------------------------------------

// A team file that finished after a reload is still listed in the team's Files (the page that started it is gone).
uploadManager.setFinisher("workspace-team", () => import("@/app/v2/(version-2)/(home)/workspace/_lib/team-upload-finisher"));

function RestoreDialog() {
  const { restore, uploads } = useUploads();
  if (!restore) return null;
  const names = uploads.filter((u) => u.restored && u.status === "paused").map((u) => u.name);
  return (
    <AlertDialog open onOpenChange={(open) => !open && uploadManager.deferRestored()}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>{restore.title}</AlertDialogTitle>
          <AlertDialogDescription>
            {restore.count === 1 ? "It" : "They"} stopped when the page was closed or refreshed ({bytesText(restore.bytes)}).
            Continue from where {restore.count === 1 ? "it" : "they"} stopped, or discard {restore.count === 1 ? "it" : "them"}.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ul className="max-h-40 space-y-1 overflow-y-auto rounded-md border border-border/60 bg-muted/30 px-3 py-2 text-sm">
          {names.slice(0, 8).map((n, i) => (
            <li key={`${n}-${i}`} className="truncate">
              {n}
            </li>
          ))}
          {names.length > 8 && <li className="text-muted-foreground">and {names.length - 8} more</li>}
        </ul>
        <AlertDialogFooter className="gap-2 sm:gap-0">
          <Button variant="ghost" onClick={() => uploadManager.deferRestored()}>
            Decide later
          </Button>
          <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => void uploadManager.discardRestored()}>
            Discard
          </Button>
          <Button onClick={() => void uploadManager.continueRestored()}>Continue</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** The question before sign-out / clear data while uploads run. Also mounted by sign-out menus outside the app layout. */
export function LeaveDialog() {
  const { leave } = useUploads();
  if (!leave) return null;
  const n = leave.active;
  const what = n === 1 ? "1 upload is" : `${n} uploads are`;
  const clear = leave.kind === "clear";
  return (
    <AlertDialog open onOpenChange={(open) => !open && uploadManager.answerLeave("stay")}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>{what} still running</AlertDialogTitle>
          <AlertDialogDescription>
            {clear
              ? "Clearing the data on this device stops them and removes their copies from this device."
              : "Signing out stops them. Continue in background keeps them on this device: you'll be asked to continue them when you sign in again."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2 sm:gap-0">
          <Button variant="ghost" onClick={() => uploadManager.answerLeave("stay")}>
            Stay
          </Button>
          <Button
            variant={clear ? "destructive" : "outline"}
            className={clear ? undefined : "text-destructive hover:text-destructive"}
            onClick={() => uploadManager.answerLeave("discard")}
          >
            {clear ? "Discard and clear" : "Discard"}
          </Button>
          {!clear && <Button onClick={() => uploadManager.answerLeave("continue")}>Continue in background</Button>}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function UploadCenter({ email }: { email?: string | null }) {
  React.useEffect(() => {
    void uploadManager.configure(email);
  }, [email]);

  // Uploads that finished with no page waiting for them (continued after a reload, retried from the panel).
  React.useEffect(
    () =>
      uploadManager.onCompleted((e) => {
        if (e.unattended) toast.success(`${e.name} uploaded`);
      }),
    [],
  );

  // Closing or reloading the tab mid-upload: the browser's own prompt (it can't carry our text).
  React.useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (uploadManager.unloadAllowed || uploadManager.activeCount() === 0) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  return (
    <>
      <UploadPanel />
      <RestoreDialog />
      <LeaveDialog />
    </>
  );
}

export default UploadCenter;
