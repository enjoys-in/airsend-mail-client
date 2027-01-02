"use client";

import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { SiAndroid, SiApple, SiThunderbird } from "react-icons/si";

type Client = {
  name: string;
  platforms: string;
  desc: string;
  icon: ReactNode;
};

// Kept in step with /docs/imap-smtp: mail apps sign in with the mailbox password
// (app passwords are for calendar apps only), IMAP 993 SSL/TLS and SMTP 587 STARTTLS.
const CLIENTS: Client[] = [
  {
    name: "Microsoft Outlook",
    platforms: "Windows & macOS desktop",
    desc: "Add your mailbox as an IMAP account. Sent Items, Deleted Items and Junk Email land in AirSend's Sent, Deleted and Spam folders, never in copies.",
    // eslint-disable-next-line @next/next/no-img-element
    icon: <img src="/email-icons/outlook.png" alt="" className="h-5 w-5" />,
  },
  {
    name: "Apple Mail",
    platforms: "macOS · iPhone · iPad",
    desc: "Add it from Internet Accounts: Apple Mail sets the ports and encryption for you, and your folders and sub-folders match webmail.",
    icon: <SiApple className="h-[18px] w-[18px]" />,
  },
  {
    name: "Mozilla Thunderbird",
    platforms: "Windows · macOS · Linux",
    desc: "Folders, sub-folders and labels, with Gmail-style labels and conversation threads through AirSend's Gmail IMAP extension.",
    icon: <SiThunderbird className="h-[18px] w-[18px] text-[#0a84ff]" />,
  },
  {
    name: "iPhone & Android mail apps",
    platforms: "Apple Mail · Gmail · Outlook Mobile",
    desc: "Sign in with your full email address as the username and your mailbox password. Shared mailboxes show up with nothing to set up.",
    icon: <SiAndroid className="h-[18px] w-[18px] text-[#3ddc84]" />,
  },
];

const SETTINGS = [
  { label: "IMAP", value: "993 · SSL/TLS" },
  { label: "SMTP", value: "587 · STARTTLS" },
];

export const SupportedClientsSection = () => {
  return (
    <section className="relative border-b border-black/[0.06] bg-[#fafafa] dark:border-white/[0.06] dark:bg-[#0a0a0c]">
      <div className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6 md:py-28 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between"
        >
          <div className="max-w-2xl">
            <h2 className="text-4xl font-semibold leading-[1.06] tracking-[-0.04em] text-[#0f0f10] sm:text-5xl dark:text-[#f5f4f6]">
              Works with the mail apps{" "}
              <span className="text-[#6d55c7] dark:text-[#9f8cff]">you already use</span>
            </h2>
            <p className="mt-5 text-[15px] font-normal leading-relaxed text-[#5f5d60] sm:text-base dark:text-[#a2a0a6]">
              Connect any standard client over encrypted IMAP and SMTP. Turn on IMAP access in
              Settings once, and your folders, labels and shared mailboxes follow you everywhere.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            {SETTINGS.map((s) => (
              <span
                key={s.label}
                className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-3.5 py-2 text-xs text-[#2c2a2f] dark:border-white/[0.1] dark:bg-[#14141b] dark:text-[#e2e0e6]"
              >
                <span className="font-semibold">{s.label}</span>
                <span className="font-mono text-[#827e85] dark:text-[#8d8a93]">{s.value}</span>
              </span>
            ))}
          </div>
        </motion.div>

        <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CLIENTS.map((client, index) => (
            <motion.div
              key={client.name}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.45, delay: index * 0.06 }}
              className="flex flex-col rounded-2xl border border-black/[0.08] bg-white p-6 dark:border-white/[0.09] dark:bg-[#111117]"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-black/[0.08] bg-[#fafafa] text-[#0f0f10] dark:border-white/[0.1] dark:bg-[#17171f] dark:text-[#f5f4f6]">
                {client.icon}
              </span>
              <h3 className="mt-5 text-lg font-semibold tracking-[-0.025em] text-[#0f0f10] dark:text-[#f5f4f6]">
                {client.name}
              </h3>
              <p className="mt-1 text-xs font-medium text-[#827e85] dark:text-[#8d8a93]">
                {client.platforms}
              </p>
              <p className="mt-3 text-[14px] font-normal leading-relaxed text-[#5f5d60] dark:text-[#a2a0a6]">
                {client.desc}
              </p>
            </motion.div>
          ))}
        </div>

        <div className="mt-8">
          <Link
            href="/docs/imap-smtp"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0f0f10] underline-offset-4 hover:underline dark:text-[#f5f4f6]"
          >
            <span>Step-by-step setup for each app</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
};
