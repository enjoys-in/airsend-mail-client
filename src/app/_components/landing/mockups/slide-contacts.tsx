"use client";

import { useState } from "react";
import {
  ChevronDown,
  Clock,
  Mail,
  MapPin,
  MoreHorizontal,
  PanelLeftClose,
  Phone,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Star,
  UserPlus,
  Users,
  Video,
  Building2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SidebarFooter } from "./desktop-shell";

interface DemoContact {
  id: string;
  name: string;
  role: string;
  company: string;
  email: string;
  phone: string;
  location: string;
  initials: string;
  bg: string;
  favorite?: boolean;
  notes: string;
}

const CONTACTS: DemoContact[] = [
  {
    id: "c1",
    name: "Maya Patel",
    role: "Product Lead",
    company: "Northstar Labs",
    email: "maya.patel@northstar.dev",
    phone: "+1 (415) 555-0182",
    location: "San Francisco, CA",
    initials: "MP",
    bg: "bg-[#3d9c87] text-white",
    favorite: true,
    notes: "Primary contact for Q2 mail infrastructure rollout and shared mailbox onboarding.",
  },
  {
    id: "c2",
    name: "Daniel Kim",
    role: "Platform Engineer",
    company: "Flectar Systems",
    email: "daniel.kim@flectar.com",
    phone: "+1 (206) 555-0149",
    location: "Seattle, WA",
    initials: "DK",
    bg: "bg-[#096de3] text-white",
    favorite: true,
    notes: "Owns SPF/DKIM DNS validation and custom SMTP relay configuration.",
  },
  {
    id: "c3",
    name: "Elena Rostova",
    role: "Design Director",
    company: "Studio Koma",
    email: "elena@studiokoma.co",
    phone: "+44 20 7946 0193",
    location: "London, UK",
    initials: "ER",
    bg: "bg-[#983fd2] text-white",
    notes: "Reviewing email templates and dark-mode typography.",
  },
  {
    id: "c4",
    name: "Omar Hassan",
    role: "Customer Ops",
    company: "Flectar Systems",
    email: "omar.hassan@flectar.com",
    phone: "+1 (312) 555-0117",
    location: "Chicago, IL",
    initials: "OH",
    bg: "bg-[#d74218] text-white",
    notes: "Manages support@flectar.com shared queue and escalation rules.",
  },
  {
    id: "c5",
    name: "Clara Chen",
    role: "Security Analyst",
    company: "Meridian Cloud",
    email: "clara.chen@meridian.io",
    phone: "+1 (646) 555-0164",
    location: "New York, NY",
    initials: "CC",
    bg: "bg-[#dea27c] text-[#1f130c]",
    notes: "Coordinating DMARC enforcement report reviews.",
  },
];

export function SlideContacts() {
  const [selectedId, setSelectedId] = useState<string>("c1");
  const [query, setQuery] = useState("");

  const filtered = CONTACTS.filter(
    (c) =>
      c.name.toLowerCase().includes(query.toLowerCase()) ||
      c.company.toLowerCase().includes(query.toLowerCase()) ||
      c.email.toLowerCase().includes(query.toLowerCase())
  );
  const selected = filtered.find((c) => c.id === selectedId) ?? null;

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[205px_250px_1fr] lg:grid-cols-[208px_275px_1fr]">
      {/* Left Sidebar (faithful to Contacts.png) */}
      <aside className="hidden min-h-0 flex-col border-r border-[#e5e7eb] bg-[#f8f9fa] md:flex dark:border-[#3a3b3c] dark:bg-[#18191a]">
        <div className="min-h-0 flex-1 overflow-y-auto p-2.5">
          <button
            type="button"
            className="mb-3 flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-[#096de3] text-[12px] font-medium text-white hover:bg-[#0862cc]"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>New contact</span>
          </button>

          <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#6b7280] dark:text-[#7c7e84]">
            All accounts
          </p>
          <div className="space-y-0.5">
            <div className="flex items-center justify-between rounded-md bg-[#e8f1fd] px-2 py-1.5 text-[11.5px] font-medium text-[#096de3] dark:bg-[#283443] dark:text-white">
              <span className="flex items-center gap-2">
                <Users className="h-3.5 w-3.5 text-[#096de3] dark:text-[#66a2e8]" />
                <span>All contacts</span>
              </span>
              <span className="text-[10px] opacity-80">{CONTACTS.length}</span>
            </div>
            <div className="flex items-center gap-2 rounded-md px-2 py-1.5 text-[11.5px] text-[#374151] dark:text-[#c7c9cf]">
              <Star className="h-3.5 w-3.5 text-amber-500" />
              <span>Favorites</span>
            </div>
            <div className="flex items-center justify-between rounded-md bg-[#efefef] px-2 py-1.5 text-[11.5px] text-[#374151] dark:bg-[#212122] dark:text-[#c7c9cf]">
              <span className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 text-[#6b7280] dark:text-[#9ca0a8]" />
                <span>Suggested</span>
              </span>
              <span className="rounded-full bg-[#e5e7eb] px-1.5 py-px text-[10px] font-medium dark:bg-[#38393a]">
                3
              </span>
            </div>
          </div>

          <div className="mt-4 border-t border-[#e5e7eb] pt-2.5 dark:border-[#2c2d2e]">
            <div className="mb-1.5 flex items-center justify-between px-2 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#6b7280] dark:text-[#7c7e84]">
              <span>Accounts</span>
              <Plus className="h-3 w-3" />
            </div>
            <div className="flex items-center gap-1.5 px-1 py-1">
              <ChevronDown className="h-3 w-3 text-[#6b7280]" />
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#096de3] text-[9px] font-semibold text-white">
                A
              </span>
              <span className="truncate text-[11px] font-medium text-[#111827] dark:text-[#e9eaec]">
                alex@flectar.com
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-2 rounded-md px-2 py-1 pl-6 text-[11.5px] text-[#374151] dark:text-[#c7c9cf]">
              <Users className="h-3.5 w-3.5 text-[#096de3] dark:text-[#66a2e8]" />
              <span>Contacts</span>
            </div>
          </div>
        </div>
        <SidebarFooter />
      </aside>

      {/* Contact List */}
      <div className="flex min-h-0 flex-col border-r border-[#e5e7eb] bg-white dark:border-[#3a3b3c] dark:bg-[#18191a]">
        <div className="flex h-11 shrink-0 items-center gap-1.5 border-b border-[#e5e7eb] px-2.5 dark:border-[#2c2d2e]">
          <PanelLeftClose className="h-3.5 w-3.5 shrink-0 text-[#6b7280] dark:text-[#9ca0a8]" />
          <div className="flex h-7 flex-1 items-center gap-1.5 rounded-full border border-[#e5e7eb] bg-[#f3f4f6] px-2.5 text-[11px] dark:border-[#3a3b3c] dark:bg-[#232425]">
            <Search className="h-3 w-3 shrink-0 text-[#6b7280]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search contacts"
              aria-label="Search contacts preview"
              className="w-full bg-transparent text-[11px] text-[#111827] outline-none placeholder:text-[#6b7280] dark:text-[#e9eaec] dark:placeholder:text-[#8d9098]"
            />
            <SlidersHorizontal className="h-3 w-3 shrink-0 text-[#6b7280]" />
          </div>
          <MoreHorizontal className="h-3.5 w-3.5 shrink-0 text-[#6b7280] dark:text-[#9ca0a8]" />
          <RefreshCw className="h-3.5 w-3.5 shrink-0 text-[#6b7280] dark:text-[#9ca0a8]" />
        </div>

        <div className="min-h-0 flex-1 divide-y divide-[#f1f2f4] overflow-y-auto dark:divide-[#2c2d2e]">
          {filtered.map((c) => {
            const active = c.id === selectedId;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedId(c.id)}
                className={cn(
                  "flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition-colors",
                  active
                    ? "bg-[#f1f5f9] dark:bg-[#303132]"
                    : "hover:bg-[#f8f9fa] dark:hover:bg-[#222325]"
                )}
              >
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
                    c.bg
                  )}
                >
                  {c.initials}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="truncate text-[12px] font-semibold text-[#111827] dark:text-white">
                      {c.name}
                    </span>
                    {c.favorite && (
                      <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />
                    )}
                  </div>
                  <div className="truncate text-[10.5px] text-[#6b7280] dark:text-[#9ca0a8]">
                    {c.role} · {c.company}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Contact Detail Pane */}
      <div className="hidden min-h-0 flex-col bg-[#f4f5f7] p-6 md:flex dark:bg-[#18191a]">
        {selected ? (
          <div className="mx-auto w-full max-w-md rounded-2xl border border-[#e5e7eb] bg-white p-6 dark:border-[#2c2d2e] dark:bg-[#212223]">
            <div className="flex items-center gap-4">
              <span
                className={cn(
                  "flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-lg font-semibold",
                  selected.bg
                )}
              >
                {selected.initials}
              </span>
              <div className="min-w-0">
                <h3 className="truncate text-[18px] font-semibold tracking-[-0.02em] text-[#111827] dark:text-white">
                  {selected.name}
                </h3>
                <p className="text-[12px] text-[#6b7280] dark:text-[#9ca0a8]">
                  {selected.role} at {selected.company}
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2">
              {[
                { icon: Mail, label: "Email" },
                { icon: Phone, label: "Call" },
                { icon: Video, label: "Meet" },
              ].map(({ icon: Icon, label }) => (
                <div
                  key={label}
                  className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#e5e7eb] bg-[#f8f9fa] text-[11.5px] font-medium text-[#111827] dark:border-[#3a3b3c] dark:bg-[#18191a] dark:text-[#e9eaec]"
                >
                  <Icon className="h-3.5 w-3.5 text-[#096de3] dark:text-[#66a2e8]" />
                  <span>{label}</span>
                </div>
              ))}
            </div>

            <div className="mt-5 space-y-3 border-t border-[#e5e7eb] pt-4 text-[12px] dark:border-[#2c2d2e]">
              <div className="flex items-center gap-2.5 text-[#374151] dark:text-[#d5d7dc]">
                <Mail className="h-3.5 w-3.5 shrink-0 text-[#6b7280]" />
                <span className="truncate">{selected.email}</span>
              </div>
              <div className="flex items-center gap-2.5 text-[#374151] dark:text-[#d5d7dc]">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#6b7280]" />
                <span>{selected.phone}</span>
              </div>
              <div className="flex items-center gap-2.5 text-[#374151] dark:text-[#d5d7dc]">
                <Building2 className="h-3.5 w-3.5 shrink-0 text-[#6b7280]" />
                <span>{selected.company}</span>
              </div>
              <div className="flex items-center gap-2.5 text-[#374151] dark:text-[#d5d7dc]">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#6b7280]" />
                <span>{selected.location}</span>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-[#e5e7eb] bg-[#f8f9fa] p-3 text-[11.5px] leading-relaxed text-[#4b5563] dark:border-[#2c2d2e] dark:bg-[#18191a] dark:text-[#9ca0a8]">
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[#6b7280] dark:text-[#7c7e84]">
                Notes
              </div>
              {selected.notes}
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#e8f1fd] text-[#096de3] dark:bg-[#283443] dark:text-[#66a2e8]">
              <Users className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-[16px] font-semibold text-[#111827] dark:text-white">
              Select a contact
            </h3>
            <p className="mt-1 text-[12px] text-[#6b7280] dark:text-[#9ca0a8]">
              View and edit contact details here.
            </p>
            <span className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d1d5db] bg-white px-3.5 text-[12px] font-medium text-[#111827] dark:border-[#3a3b3c] dark:bg-[#18191a] dark:text-white">
              <UserPlus className="h-3.5 w-3.5" />
              New contact
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
