"use client";

import React, { useState } from "react";
import { cn } from "@/lib/utils";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  Menu,
  Inbox,
  Send,
  File,
  Trash2,
  Star,
  Archive,
  AlertCircle,
  Folder,
  Tag,
  ChevronDown,
  ChevronRight,
  Plus,
  Check,
  X,
  CalendarClock,
  BellRing,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { useMailStore } from "@/store/mails";
import { AccountSwitcherV2 } from "./AccountSwitcher";
import { MailLablesType } from "@/lib/types/MailBoxListResponse.interface";
import { useScheduledMails } from "@/hooks/use-scheduled-mails";
import { useFollowUps } from "@/hooks/use-mail-tools";
import { NextMeetingCard } from "./NextMeetingCard";
import { MailboxCount } from "./MailboxCount";
import { mailboxTitle, reservedMailboxMessage } from "@/lib/mail/mailbox-aliases";
import { toast } from "sonner";
import { SharedMailboxesSection } from "./SharedMailboxesSection";
import QuotaComponent from "./QuotaComponent";

// Well-known folder icons
const folderIconMap: Record<string, React.ElementType> = {
  inbox: Inbox,
  sent: Send,
  drafts: File,
  trash: Trash2,
  deleted: Trash2,
  starred: Star,
  archive: Archive,
  spam: AlertCircle,
  junk: AlertCircle,
};

// ==========================================================================
// MobileMailSidebar — sheet-based mail sidebar for mobile
// ==========================================================================

export function MobileMailSidebar() {
  const pathname = usePathname();
  const all_folders = useMailStore((state) => state.all_folders);
  const all_labels = useMailStore((state) => state.all_labels);
  const all_mailbox = useMailStore((state) => state.all_mailbox);
  const setAllFolders = useMailStore((state) => state.setAllFolders);
  const setAllLabels = useMailStore((state) => state.setAllLabels);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [foldersOpen, setFoldersOpen] = useState(true);
  const [labelsOpen, setLabelsOpen] = useState(true);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [creatingLabel, setCreatingLabel] = useState(false);
  const [newItemName, setNewItemName] = useState("");

  // The lists come from IndexedDB through a live query (components/common/MailboxListsSync): no request here

  // Extract current folder from pathname (none on the Scheduled, Follow-ups and Mail merge views)
  const onScheduled = pathname.startsWith("/v2/u/scheduled") || pathname.startsWith("/v2/u/follow-ups") || pathname.startsWith("/v2/u/mail-merge");
  const folderMatch = pathname.match(/\/mail\/([^/]+)/);
  const currentFolder = folderMatch?.[1] ?? (onScheduled ? "" : "inbox");

  return (
    <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8 md:hidden shrink-0">
          <Menu className="size-4" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-[300px] p-0 flex flex-col">
        {/* pr-10: room for the sheet's close button, which sat on the account switcher's arrow */}
        <SheetHeader className="border-b p-0 pr-10">
          <SheetTitle className="sr-only">Mail</SheetTitle>
          <AccountSwitcherV2 />
        </SheetHeader>

        <ScrollArea className="flex-1">
          <div className="px-2 py-2">
            <NextMeetingCard className="mb-2" onNavigate={() => setSheetOpen(false)} />

            {/* Mailboxes (Inbox, Sent, Drafts, Trash, etc.) */}
            <nav className="space-y-0.5">
              {(all_mailbox || []).map((mailbox) => {
                const mailboxName = mailbox.path?.toLowerCase() ?? "";
                const Icon = folderIconMap[mailboxName] || Inbox;
                const isActive =
                  currentFolder === mailboxName ||
                  currentFolder === mailbox.path;
                const hasUnread = (mailbox.unread_count ?? 0) > 0;
                return (
                  <MobileMailboxRow
                    key={mailbox.path}
                    href={`/v2/u/mail/${mailbox.path.toLowerCase()}`}
                    icon={Icon}
                    label={mailboxTitle(mailbox)}
                    selected={isActive}
                    count={hasUnread ? (mailbox.unread_count ?? 0) : (mailbox.total_count ?? 0)}
                    unread={hasUnread}
                    onNavigate={() => setSheetOpen(false)}
                  />
                );
              })}
              <MobileScheduledEntry selected={pathname.startsWith("/v2/u/scheduled")} onNavigate={() => setSheetOpen(false)} />
              <MobileMailToolEntries pathname={pathname} onNavigate={() => setSheetOpen(false)} />
            </nav>

            {(all_mailbox || []).length > 0 && (
              <div className="mx-2 my-2">
                <Separator className="bg-border/30" />
              </div>
            )}

            {/* Custom Folders — always visible (matches desktop) */}
            <Collapsible open={foldersOpen} onOpenChange={setFoldersOpen}>
              <div className="flex items-center justify-between py-1.5">
                <CollapsibleTrigger asChild>
                  <button className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground">
                    {foldersOpen ? (
                      <ChevronDown className="size-3" />
                    ) : (
                      <ChevronRight className="size-3" />
                    )}
                    Folders
                  </button>
                </CollapsibleTrigger>
              </div>
              <CollapsibleContent className="space-y-0.5">
                {(all_folders || []).map((folder) => {
                  const folderName = folder.title?.toLowerCase() ?? "";
                  const Icon = folderIconMap[folderName] || Folder;
                  const isActive = currentFolder === folderName || currentFolder === folder.title;
                  return (
                    <Link
                      key={folder.title}
                      href={`/v2/u/mail/${folder.title}`}
                      onClick={() => setSheetOpen(false)}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm transition-colors",
                        isActive
                          ? "bg-accent text-accent-foreground font-medium"
                          : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                      )}
                    >
                      <Icon className="size-4 shrink-0" />
                      <span className="truncate text-xs capitalize">
                        {folder.title}
                      </span>
                      {(folder.total_count ?? 0) > 0 && (
                        <span className="ml-auto text-[10px] font-medium tabular-nums text-muted-foreground">
                          {folder.total_count}
                        </span>
                      )}
                    </Link>
                  );
                })}

                {creatingFolder && (
                  <div className="flex items-center gap-2 rounded-md px-2 py-1.5 bg-muted/50">
                    <Folder className="size-4 shrink-0 text-muted-foreground" />
                    <input
                      type="text"
                      value={newItemName}
                      onChange={(e) => setNewItemName(e.target.value)}
                      placeholder="New folder"
                      className="flex-1 text-xs bg-transparent border-none outline-none text-foreground placeholder:text-muted-foreground/40"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newItemName.trim()) {
                          const reserved = reservedMailboxMessage(newItemName);
                          if (reserved) { toast.error(reserved); return; }
                          const updated = [...(all_folders || []), {
                            title: newItemName.trim(),
                            path: newItemName.trim(),
                            total_count: 0,
                            unread_count: 0,
                            read_count: 0,
                            type: MailLablesType.FOLDER,
                          } as any];
                          setAllFolders(updated);
                          setNewItemName("");
                          setCreatingFolder(false);
                        }
                        if (e.key === "Escape") {
                          setNewItemName("");
                          setCreatingFolder(false);
                        }
                      }}
                    />
                    <button
                      onClick={() => {
                        if (newItemName.trim()) {
                          const reserved = reservedMailboxMessage(newItemName);
                          if (reserved) { toast.error(reserved); return; }
                          const updated = [...(all_folders || []), {
                            title: newItemName.trim(),
                            path: newItemName.trim(),
                            total_count: 0,
                            unread_count: 0,
                            read_count: 0,
                            type: MailLablesType.FOLDER,
                          } as any];
                          setAllFolders(updated);
                          setNewItemName("");
                          setCreatingFolder(false);
                        }
                      }}
                      className="p-0.5 rounded hover:bg-accent text-emerald-500"
                    >
                      <Check className="size-3" />
                    </button>
                    <button
                      onClick={() => { setNewItemName(""); setCreatingFolder(false); }}
                      className="p-0.5 rounded hover:bg-accent text-red-400"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                )}

                <button
                  onClick={() => { setCreatingFolder(true); setCreatingLabel(false); setNewItemName(""); }}
                  className="flex items-center gap-1 px-2 py-1 text-[11px] text-muted-foreground/50 hover:text-muted-foreground transition-colors"
                >
                  <Plus className="size-3" />
                  Add
                </button>
              </CollapsibleContent>
            </Collapsible>

            <div className="mx-2 my-1">
              <Separator className="bg-border/30" />
            </div>

            {/* Labels — always visible (matches desktop) */}
            <Collapsible open={labelsOpen} onOpenChange={setLabelsOpen}>
              <div className="flex items-center justify-between py-1.5">
                <CollapsibleTrigger asChild>
                  <button className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground">
                    {labelsOpen ? (
                      <ChevronDown className="size-3" />
                    ) : (
                      <ChevronRight className="size-3" />
                    )}
                    Labels
                  </button>
                </CollapsibleTrigger>
              </div>
              <CollapsibleContent className="space-y-0.5">
                {(all_labels || []).map((label) => {
                  const isActive = currentFolder === label.title;
                  return (
                    <Link
                      key={label.title}
                      href={`/v2/u/mail/${label.title}`}
                      onClick={() => setSheetOpen(false)}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm transition-colors",
                        isActive
                          ? "bg-accent text-accent-foreground font-medium"
                          : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                      )}
                    >
                      <Tag className="size-4 shrink-0" />
                      <span className="truncate text-xs capitalize">
                        {label.title}
                      </span>
                      {(label.total_count ?? 0) > 0 && (
                        <span className="ml-auto text-[10px] font-medium tabular-nums text-muted-foreground">
                          {label.total_count}
                        </span>
                      )}
                    </Link>
                  );
                })}

                {creatingLabel && (
                  <div className="flex items-center gap-2 rounded-md px-2 py-1.5 bg-muted/50">
                    <Tag className="size-4 shrink-0 text-muted-foreground" />
                    <input
                      type="text"
                      value={newItemName}
                      onChange={(e) => setNewItemName(e.target.value)}
                      placeholder="New label"
                      className="flex-1 text-xs bg-transparent border-none outline-none text-foreground placeholder:text-muted-foreground/40"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newItemName.trim()) {
                          const reserved = reservedMailboxMessage(newItemName);
                          if (reserved) { toast.error(reserved); return; }
                          const updated = [...(all_labels || []), {
                            title: newItemName.trim(),
                            path: newItemName.trim(),
                            total_count: 0,
                            unread_count: 0,
                            read_count: 0,
                            type: MailLablesType.LABEL,
                          } as any];
                          setAllLabels(updated);
                          setNewItemName("");
                          setCreatingLabel(false);
                        }
                        if (e.key === "Escape") {
                          setNewItemName("");
                          setCreatingLabel(false);
                        }
                      }}
                    />
                    <button
                      onClick={() => {
                        if (newItemName.trim()) {
                          const reserved = reservedMailboxMessage(newItemName);
                          if (reserved) { toast.error(reserved); return; }
                          const updated = [...(all_labels || []), {
                            title: newItemName.trim(),
                            path: newItemName.trim(),
                            total_count: 0,
                            unread_count: 0,
                            read_count: 0,
                            type: MailLablesType.LABEL,
                          } as any];
                          setAllLabels(updated);
                          setNewItemName("");
                          setCreatingLabel(false);
                        }
                      }}
                      className="p-0.5 rounded hover:bg-accent text-emerald-500"
                    >
                      <Check className="size-3" />
                    </button>
                    <button
                      onClick={() => { setNewItemName(""); setCreatingLabel(false); }}
                      className="p-0.5 rounded hover:bg-accent text-red-400"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                )}

                <button
                  onClick={() => { setCreatingLabel(true); setCreatingFolder(false); setNewItemName(""); }}
                  className="flex items-center gap-1 px-2 py-1 text-[11px] text-muted-foreground/50 hover:text-muted-foreground transition-colors"
                >
                  <Plus className="size-3" />
                  Add
                </button>
              </CollapsibleContent>
            </Collapsible>

            {/* Mailboxes shared with the account, as on desktop (nothing when none is shared) */}
            <div className="-mx-2">
              <SharedMailboxesSection onNavigate={() => setSheetOpen(false)} />
            </div>
          </div>
        </ScrollArea>

        {/* Storage of the mailbox open (the account's own, or the shared one), as in the desktop sidebar's footer */}
        <div className="shrink-0 border-t border-border/40 px-3 py-2.5">
          <QuotaComponent />
        </div>
      </SheetContent>
    </Sheet>
  );
}

/**
 * One row of the mailbox list. The mailboxes and Scheduled are all this one, so they share padding,
 * icon size and count badge and line up.
 */
function MobileMailboxRow({
  href,
  icon: Icon,
  label,
  selected,
  count,
  unread = false,
  onNavigate,
}: {
  href: string;
  icon: React.ElementType;
  label: string;
  selected: boolean;
  count: number;
  /** The count is unread mail: shown as a badge. */
  unread?: boolean;
  onNavigate: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={selected ? "page" : undefined}
      className={cn(
        "flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm transition-colors",
        selected
          ? "bg-accent text-accent-foreground font-medium"
          : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
      )}
    >
      <Icon className="size-4 shrink-0" />
      <span className="truncate text-xs capitalize">{label}</span>
      <MailboxCount count={count} unread={unread} className="ml-auto" />
    </Link>
  );
}

/** "Scheduled" (mail waiting for its send time), as on desktop: hidden where the API has no scheduled send. */
function MobileScheduledEntry({ selected, onNavigate }: { selected: boolean; onNavigate: () => void }) {
  const { available, pending } = useScheduledMails();
  if (!available) return null;
  return (
    <MobileMailboxRow
      href="/v2/u/scheduled"
      icon={CalendarClock}
      label="Scheduled"
      selected={selected}
      count={pending}
      onNavigate={onNavigate}
    />
  );
}

/** "Follow-ups" and "Mail merge", as on desktop: hidden where the API has no follow-ups. */
function MobileMailToolEntries({ pathname, onNavigate }: { pathname: string; onNavigate: () => void }) {
  const { available, attention } = useFollowUps();
  if (!available) return null;
  return (
    <>
      <MobileMailboxRow
        href="/v2/u/follow-ups"
        icon={BellRing}
        label="Follow-ups"
        selected={pathname.startsWith("/v2/u/follow-ups")}
        count={attention}
        unread={attention > 0}
        onNavigate={onNavigate}
      />
      <MobileMailboxRow
        href="/v2/u/mail-merge"
        icon={Users}
        label="Mail merge"
        selected={pathname.startsWith("/v2/u/mail-merge")}
        count={0}
        onNavigate={onNavigate}
      />
    </>
  );
}
