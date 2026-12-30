"use client";

import React, { useEffect, useState } from "react";
import { X, Copy, Check, Edit3, Trash2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

interface MeetWhiteboardDrawerProps {
  callId?: string;
  onClose: () => void;
}

export default function MeetWhiteboardDrawer({ callId, onClose }: MeetWhiteboardDrawerProps) {
  const storageKey = callId ? `airsend:meet:notes:${callId}` : null;
  const [notes, setNotes] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!storageKey || typeof window === "undefined") return;
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) setNotes(saved);
    } catch {
      /* private mode */
    }
  }, [storageKey]);

  const updateNotes = (value: string) => {
    setNotes(value);
    if (!storageKey || typeof window === "undefined") return;
    try {
      if (value) window.localStorage.setItem(storageKey, value);
      else window.localStorage.removeItem(storageKey);
    } catch {
      /* private mode */
    }
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText(notes);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="absolute inset-y-0 right-0 flex h-full w-full sm:w-96 xl:static flex-col border-l border-slate-800 bg-slate-900/95 backdrop-blur-md text-slate-100 z-30 shadow-2xl">
      {/* Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-800 px-4">
        <div className="flex items-center gap-2">
          <Edit3 className="size-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-white">Meeting Notes & Whiteboard</h3>
        </div>
        <Button
          size="icon"
          variant="ghost"
          onClick={onClose}
          className="size-8 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="size-4" />
        </Button>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-4 space-y-3">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Meeting notes saved for this room</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={handleCopy}
            disabled={!notes.trim()}
            className="h-7 text-xs gap-1 text-slate-300 hover:text-white"
          >
            {copied ? <Check className="size-3 text-emerald-400" /> : <Copy className="size-3" />}
            <span>{copied ? "Copied" : "Copy notes"}</span>
          </Button>
        </div>

        <Textarea
          value={notes}
          onChange={(e) => updateNotes(e.target.value)}
          placeholder="Take collaborative meeting notes..."
          className="flex-1 resize-none bg-slate-950 border-slate-800 text-slate-100 font-mono text-xs leading-relaxed p-3 focus-visible:ring-emerald-500 rounded-xl"
        />

        <div className="flex items-center justify-between pt-1">
          <Button
            size="sm"
            variant="outline"
            onClick={() => updateNotes(notes ? `${notes}\n• Action item: ` : "• Action item: ")}
            className="h-8 text-xs gap-1 border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <Plus className="size-3" />
            Add item
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => updateNotes("")}
            disabled={!notes}
            className="h-8 text-xs gap-1 text-red-400 hover:bg-red-500/10"
          >
            <Trash2 className="size-3" />
            Clear
          </Button>
        </div>
      </div>
    </div>
  );
}
