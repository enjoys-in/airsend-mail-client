"use client";

import { useState } from "react";
import {
  Captions,
  FileText,
  Hand,
  HelpCircle,
  ImagePlus,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  MoreHorizontal,
  PhoneOff,
  Search,
  Send,
  Smile,
  Users,
  Video,
  VideoOff,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const PARTICIPANTS = [
  { initials: "MC", name: "Maya Chen", speaking: true },
  { initials: "DR", name: "Diego Ruiz" },
  { initials: "PS", name: "Priya Shah", muted: true, raisedHand: true },
  { initials: "JL", name: "Jordan Lee", muted: true },
  { initials: "NK", name: "Noah Kim" },
  { initials: "AM", name: "Alex Morgan (you)" },
];

interface CallMsg {
  sender: string;
  time: string;
  text: string;
  reaction?: string;
}

const INITIAL_CALL_MESSAGES: CallMsg[] = [
  { sender: "Maya Chen", time: "14:03", text: "The plan and dates are in the agenda." },
  { sender: "Diego Ruiz", time: "14:05", text: "48 beta customers so far!", reaction: "🎉 3" },
  { sender: "Priya Shah", time: "14:06", text: "Sharing the new screens in a minute." },
  { sender: "You", time: "14:07", text: "Great, thank you Priya." },
];

export function SlideCall() {
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(false);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [chatOpen, setChatOpen] = useState(true);
  const [messages, setMessages] = useState<CallMsg[]>(INITIAL_CALL_MESSAGES);
  const [draft, setDraft] = useState("");

  const sendMsg = () => {
    const t = draft.trim();
    if (!t) return;
    setMessages((prev) => [...prev, { sender: "You", time: "Now", text: t }]);
    setDraft("");
  };

  return (
    <div className="flex h-[515px] w-full overflow-hidden rounded-2xl border border-[#d1d5db] bg-[#f4f5f7] text-left text-[#111827] shadow-[0_2px_8px_rgba(0,0,0,0.04),0_22px_54px_-20px_rgba(15,15,16,0.18)] sm:h-[550px] dark:border-[#2e3035] dark:bg-[#1a1b1d] dark:text-[#e9eaec] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.03)_inset,0_26px_68px_-20px_rgba(0,0,0,0.88)]">
      {/* Left Video Stage */}
      <div className="flex min-w-0 flex-1 flex-col p-3 sm:p-4">
        {/* 3×2 Participant Tile Grid */}
        <div className="grid min-h-0 flex-1 grid-cols-2 gap-2.5 sm:grid-cols-3">
          {PARTICIPANTS.map((p) => (
            <div
              key={p.initials}
              className={cn(
                "relative flex items-center justify-center overflow-hidden rounded-xl border-2 bg-[#e5e7eb] transition-colors dark:bg-[#3c4043]",
                p.speaking
                  ? "border-[#3b82f6] dark:border-[#8ab4f8]"
                  : "border-transparent"
              )}
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#60a5fa] text-base font-semibold text-white shadow-sm sm:h-16 sm:w-16 sm:text-lg dark:bg-[#669df6]">
                {p.initials}
              </span>

              <div className="absolute bottom-2 left-2 inline-flex max-w-[calc(100%-1rem)] items-center gap-1 rounded-md bg-black/55 px-2 py-0.5 text-[10.5px] font-medium text-white">
                {p.muted && <MicOff className="h-2.5 w-2.5 shrink-0 text-[#f87171]" />}
                {p.raisedHand && <Hand className="h-2.5 w-2.5 shrink-0 text-white" />}
                <span className="truncate">{p.name}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Live Captions Pill */}
        {captionsOn && (
          <div className="mt-3 flex justify-center">
            <div className="max-w-full truncate rounded-full bg-[#111827] px-4 py-1.5 text-[11px] font-normal text-white dark:bg-[#0f1012]">
              <span className="font-semibold text-[#93c5fd]">Maya Chen:</span>{" "}
              The design freeze is tomorrow, and the beta starts on Monday.
            </div>
          </div>
        )}

        {/* Bottom Call Controls Bar */}
        <div className="mt-3 flex items-center justify-between gap-2 pt-1">
          <span className="hidden truncate text-[12px] font-medium text-[#4b5563] lg:block dark:text-[#9ca0a8]">
            Launch review
          </span>

          <div className="mx-auto flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setMicOn((v) => !v)}
              aria-label="Toggle microphone"
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-full transition-colors",
                micOn
                  ? "bg-white text-[#111827] shadow-sm dark:bg-[#3c4043] dark:text-white"
                  : "bg-[#ea4335] text-white"
              )}
            >
              {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => setCamOn((v) => !v)}
              aria-label="Toggle camera"
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-full transition-colors",
                camOn
                  ? "bg-white text-[#111827] shadow-sm dark:bg-[#3c4043] dark:text-white"
                  : "bg-[#ea4335] text-white"
              )}
            >
              {camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
            </button>

            {[
              { icon: MonitorUp, label: "Present" },
              { icon: Hand, label: "Raise hand" },
              { icon: Smile, label: "Reactions", hideSm: true },
            ].map(({ icon: Icon, label, hideSm }) => (
              <button
                key={label}
                type="button"
                aria-label={label}
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#111827] shadow-sm dark:bg-[#3c4043] dark:text-white",
                  hideSm && "hidden sm:flex"
                )}
              >
                <Icon className="h-4 w-4" />
              </button>
            ))}

            <button
              type="button"
              onClick={() => setCaptionsOn((v) => !v)}
              aria-label="Toggle captions"
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-full transition-colors",
                captionsOn
                  ? "bg-[#dbeafe] text-[#1e3a8a] dark:bg-[#a8c7fa] dark:text-[#0b1b36]"
                  : "bg-white text-[#111827] dark:bg-[#3c4043] dark:text-white"
              )}
            >
              <Captions className="h-4 w-4" />
            </button>

            <button
              type="button"
              aria-label="More options"
              className="hidden h-9 w-9 items-center justify-center rounded-full bg-white text-[#111827] shadow-sm sm:flex dark:bg-[#3c4043] dark:text-white"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>

            <button
              type="button"
              aria-label="Leave call"
              className="flex h-9 w-12 items-center justify-center rounded-full bg-[#ea4335] text-white"
            >
              <PhoneOff className="h-4 w-4" />
            </button>

            <button
              type="button"
              aria-label="Participants"
              className="hidden h-9 w-9 items-center justify-center rounded-full bg-white text-[#111827] shadow-sm md:flex dark:bg-[#3c4043] dark:text-white"
            >
              <Users className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setChatOpen((v) => !v)}
              aria-label="Toggle in-call chat"
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-full transition-colors",
                chatOpen
                  ? "bg-[#dbeafe] text-[#1e3a8a] dark:bg-[#a8c7fa] dark:text-[#0b1b36]"
                  : "bg-white text-[#111827] dark:bg-[#3c4043] dark:text-white"
              )}
            >
              <MessageSquare className="h-4 w-4" />
            </button>

            <button
              type="button"
              aria-label="Notes"
              className="hidden h-9 w-9 items-center justify-center rounded-full bg-white text-[#111827] shadow-sm lg:flex dark:bg-[#3c4043] dark:text-white"
            >
              <FileText className="h-4 w-4" />
            </button>

            <button
              type="button"
              aria-label="Help"
              className="hidden h-9 w-9 items-center justify-center rounded-full bg-white text-[#111827] shadow-sm lg:flex dark:bg-[#3c4043] dark:text-white"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
          </div>

          <span className="hidden w-20 lg:block" aria-hidden="true" />
        </div>
      </div>

      {/* Right In-Call Messages Drawer */}
      {chatOpen && (
        <aside className="hidden w-[280px] shrink-0 flex-col border-l border-[#e5e7eb] bg-white md:flex dark:border-[#2e3035] dark:bg-[#1b1c1f]">
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-[#e5e7eb] px-3.5 dark:border-[#2e3035]">
            <span className="text-[13px] font-semibold text-[#111827] dark:text-white">
              In-call messages
            </span>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              aria-label="Close chat drawer"
              className="text-[#6b7280] hover:text-[#111827] dark:text-[#9ca0a8] dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-3 pb-2">
            <div className="flex h-8 items-center gap-2 rounded-lg border border-[#d1d5db] bg-[#f8f9fa] px-2.5 text-[11px] text-[#6b7280] dark:border-[#35373c] dark:bg-[#151618] dark:text-[#8d9098]">
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span>Search messages</span>
            </div>
          </div>

          <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-3.5 py-2">
            {messages.map((m, i) => (
              <div key={`${m.sender}-${i}`}>
                <div className="flex items-baseline gap-2">
                  <span className="text-[11.5px] font-semibold text-[#111827] dark:text-white">
                    {m.sender}
                  </span>
                  <span className="text-[10px] text-[#6b7280] dark:text-[#8d9098]">
                    {m.time}
                  </span>
                </div>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#374151] dark:text-[#d5d7dc]">
                  {m.text}
                </p>
                {m.reaction && (
                  <span className="mt-1 inline-flex items-center rounded-full border border-[#60a5fa] bg-[#dbeafe] px-2 py-0.5 text-[10px] font-medium text-[#1e3a8a] dark:bg-[#1e2f4d] dark:text-[#93c5fd]">
                    {m.reaction}
                  </span>
                )}
              </div>
            ))}
          </div>

          <div className="flex shrink-0 items-center gap-2 border-t border-[#e5e7eb] p-2.5 dark:border-[#2e3035]">
            <Users className="h-3.5 w-3.5 shrink-0 text-[#6b7280] dark:text-[#9ca0a8]" />
            <ImagePlus className="h-3.5 w-3.5 shrink-0 text-[#6b7280] dark:text-[#9ca0a8]" />
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendMsg()}
              placeholder="Send a message..."
              aria-label="Send in-call message preview"
              className="h-8 min-w-0 flex-1 rounded-full border border-[#d1d5db] bg-[#f8f9fa] px-3 text-[11px] text-[#111827] outline-none placeholder:text-[#6b7280] dark:border-[#35373c] dark:bg-[#151618] dark:text-white dark:placeholder:text-[#8d9098]"
            />
            <button
              type="button"
              onClick={sendMsg}
              aria-label="Send message"
              className="text-[#6b7280] hover:text-[#1d7bf2] dark:text-[#9ca0a8] dark:hover:text-[#60a5fa]"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </aside>
      )}
    </div>
  );
}
