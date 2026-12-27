"use client";

import { motion } from "framer-motion";
import { Server, Settings2, ShieldCheck } from "lucide-react";

const ITEMS = [
  {
    icon: Server,
    text: "Auto-configuration",
    desc: "Our email servers support IMAP, POP3, and SMTP by default, so you can configure your email hosting with third-party mail clients, such as Apple Mail, Outlook, Thunderbird, or any other email app on your desktop or mobile device. Automatic configuration will make setting up these apps easier.",
  },
  {
    icon: Settings2,
    text: "User-friendly management",
    desc: "Our email comes with an intuitive control panel. It includes everything you need to manage your email accounts – from device configuration to DNS settings. You can also try our easy-to-use webmail client to send emails, organize mailboxes and emails, and add new contacts.",
  },
  {
    icon: ShieldCheck,
    text: "Advanced email messaging security",
    desc: "Protect every mailbox with TLS encryption, SPF, DKIM, and DMARC authentication, two-factor authentication, passkeys, and server-side spam filtering.",
  },
];

export const Feedback = () => {
  return (
    <section className="relative border-b border-black/[0.06] bg-[#fafafa] dark:border-white/[0.06] dark:bg-[#0a0a0c]">
      <div className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6 md:py-28 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.5 }}
          className="max-w-3xl"
        >
          <h2 className="text-4xl font-semibold leading-[1.06] tracking-[-0.04em] text-[#0f0f10] sm:text-5xl dark:text-[#f5f4f6]">
            Stay professional with{" "}
            <span className="text-[#6d55c7] dark:text-[#9f8cff]">
              email@yourdomain.com
            </span>
          </h2>
        </motion.div>

        <div className="mt-14 grid grid-cols-1 divide-y divide-black/[0.08] border-y border-black/[0.08] lg:grid-cols-3 lg:divide-x lg:divide-y-0 dark:divide-white/[0.08] dark:border-white/[0.08]">
          {ITEMS.map((item, index) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.text}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.45, delay: index * 0.06 }}
                className="py-8 lg:px-7 lg:py-10 lg:first:pl-0 lg:last:pr-0"
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-black/[0.08] bg-white text-[#0f0f10] dark:border-white/[0.1] dark:bg-[#14141b] dark:text-[#e5e3ea]">
                  <Icon className="h-4 w-4" strokeWidth={1.65} />
                </span>
                <h3 className="mt-5 text-xl font-semibold tracking-[-0.025em] text-[#0f0f10] dark:text-[#f5f4f6]">
                  {item.text}
                </h3>
                <p className="mt-3 text-[14px] font-normal leading-relaxed text-[#5f5d60] dark:text-[#a2a0a6]">
                  {item.desc}
                </p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
