"use client";

import React, { useState } from "react";
import { X, Copy, Check, Link2, Paperclip, FileText, ExternalLink, Download, Lock, Users, Hash, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMeetUrl } from "../_lib/api";
import { useChatStore } from "../_lib/chat-store";
import { formatBytes } from "../_lib/file-utils";
import { downloadWorkspaceFile, filesErrorMessage } from "../_lib/files-api";
import { findMeetingForCall } from "../_lib/meet/channel-meeting-lifecycle";
import { toast } from "sonner";

interface MeetDetailsDrawerProps {
  callId: string;
  title: string;
  onClose: () => void;
}

export default function MeetDetailsDrawer({
  callId,
  title,
  onClose,
}: MeetDetailsDrawerProps) {
  const { meetings, files, members } = useChatStore();
  const matchedMeeting = findMeetingForCall(meetings, callId);

  const attachedFiles = files.filter((f) =>
    matchedMeeting?.channelId ? f.channelId === matchedMeeting.channelId : true,
  );

  const [activeTab, setActiveTab] = useState<"info" | "attachments">("info");
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const meetUrl = formatMeetUrl(callId);
  const organizerName =
    matchedMeeting?.organizerName ||
    members.find((m) => m.email?.toLowerCase() === matchedMeeting?.organizerId?.toLowerCase())?.displayName ||
    "Host";

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(meetUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyAll = () => {
    const lines = [
      `Meeting: ${title}`,
      `Organizer: ${organizerName}`,
      `Link: ${meetUrl}`,
    ];
    if (matchedMeeting?.passcode) {
      lines.push(`Passcode: ${matchedMeeting.passcode}`);
    }
    navigator.clipboard?.writeText(lines.join("\n"));
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  };

  const handleDownloadFile = async (file: (typeof attachedFiles)[number]) => {
    if (downloadingId) return;
    if (!file.fileId) {
      if (file.url) window.open(file.url, "_blank", "noopener,noreferrer");
      return;
    }
    setDownloadingId(file.id);
    try {
      await downloadWorkspaceFile(file.fileId, file.name);
    } catch (err) {
      toast.error(filesErrorMessage(err, "Could not download file"));
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="absolute inset-y-0 right-0 flex h-full w-full sm:w-96 xl:static flex-col border-l border-slate-800 bg-slate-900/95 backdrop-blur-md text-slate-100 z-30 shadow-2xl">
      {/* Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-800 px-4">
        <h3 className="text-sm font-semibold text-white">Meeting details</h3>
        <Button
          size="icon"
          variant="ghost"
          onClick={onClose}
          className="size-8 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="size-4" />
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 px-4">
        <button
          onClick={() => setActiveTab("info")}
          className={`flex items-center gap-2 py-3 px-2 text-xs font-semibold border-b-2 transition-all ${
            activeTab === "info"
              ? "border-blue-500 text-blue-400"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <Link2 className="size-3.5" />
          Joining info
        </button>
        <button
          onClick={() => setActiveTab("attachments")}
          className={`flex items-center gap-2 py-3 px-2 text-xs font-semibold border-b-2 transition-all ${
            activeTab === "attachments"
              ? "border-blue-500 text-blue-400"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          <Paperclip className="size-3.5" />
          Attachments ({attachedFiles.length})
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
        {activeTab === "info" ? (
          <>
            <div>
              <span className="text-[11px] font-medium text-slate-400 block mb-1">
                Meeting link
              </span>
              <div className="flex items-center justify-between rounded-xl bg-slate-950 p-3 border border-slate-800">
                <span className="font-mono text-slate-200 truncate pr-2 select-all">
                  {meetUrl}
                </span>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={handleCopyLink}
                  className="size-7 shrink-0 text-slate-400 hover:text-white"
                >
                  {copiedLink ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
                </Button>
              </div>
            </div>

            {matchedMeeting && (
              <div className="rounded-xl bg-slate-950 p-3 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-slate-300">
                  <span className="flex items-center gap-1.5 text-slate-400">
                    <Users className="size-3.5" />
                    Organizer
                  </span>
                  <span className="font-medium text-slate-200">{organizerName}</span>
                </div>
                {matchedMeeting.channelName && (
                  <div className="flex items-center justify-between text-slate-300">
                    <span className="flex items-center gap-1.5 text-slate-400">
                      <Hash className="size-3.5" />
                      Channel
                    </span>
                    <span className="font-medium text-blue-400">#{matchedMeeting.channelName}</span>
                  </div>
                )}
                {matchedMeeting.passcode && (
                  <div className="flex items-center justify-between text-slate-300">
                    <span className="flex items-center gap-1.5 text-slate-400">
                      <Lock className="size-3.5" />
                      Passcode
                    </span>
                    <span className="font-mono text-slate-200">{matchedMeeting.passcode}</span>
                  </div>
                )}
              </div>
            )}

            <Button
              onClick={handleCopyAll}
              className="w-full h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-medium text-xs gap-2 border border-slate-700"
            >
              {copiedAll ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
              <span>{copiedAll ? "Copied joining info" : "Copy joining info"}</span>
            </Button>

            <a
              href={meetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center w-full h-10 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-medium text-xs gap-2 shadow-sm transition-opacity"
            >
              <ExternalLink className="size-3.5" />
              <span>Open in meet.airsend.in</span>
            </a>
          </>
        ) : (
          <div className="space-y-3">
            {attachedFiles.length === 0 ? (
              <div className="rounded-xl bg-slate-950/70 p-6 border border-slate-800 text-center space-y-1.5">
                <FileText className="size-6 mx-auto text-slate-500" />
                <p className="text-xs font-medium text-slate-300">No attachments yet</p>
                <p className="text-[11px] text-slate-500">
                  Files shared in {matchedMeeting?.channelName ? `#${matchedMeeting.channelName}` : "this workspace"} will appear here.
                </p>
              </div>
            ) : (
              attachedFiles.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center gap-3 rounded-xl bg-slate-950 p-3 border border-slate-800"
                >
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-400">
                    <FileText className="size-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="font-semibold text-slate-200 block truncate">
                      {file.name}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {formatBytes(file.size)} • {file.uploaderName}
                    </span>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    disabled={downloadingId === file.id}
                    onClick={() => void handleDownloadFile(file)}
                    className="size-7 shrink-0 text-slate-400 hover:text-white"
                    title="Download file"
                  >
                    {downloadingId === file.id ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Download className="size-3.5" />
                    )}
                  </Button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
