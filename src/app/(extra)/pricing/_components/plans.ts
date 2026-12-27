/**
 * The one source for prices and plan limits on /pricing: the plan cards, the comparison table and the
 * market comparison all read from here, so they always show the same numbers.
 *
 * Limits the API enforces for everybody (airsend-api): 25 MB per message (SmtpAcceptor, OutgoingMailHandlers),
 * 10 webhooks per account (AccountWebhooks.controller), 1 alias on Free (PlanPolicy), API rates (api-limit.entity).
 * Files has no storage quota: every organization connects its own storage; one file can be up to 2000 MB.
 */
export type PlanId = "free" | "startup" | "scaler" | "professional" | "teams";

export type BillingTerm = "monthly" | "quarterly" | "annually";

export interface Plan {
  id: PlanId;
  name: string;
  description: string;
  /** INR a month, billed monthly. The other terms are worked out from it (see priceFor). */
  monthly: number;
  tag?: string;
  cta: string;
  domains: string;
  mailboxes: string;
  /** Per mailbox. */
  storage: string;
  /** Per mailbox. */
  emailsPerDay: string;
  aliases: string;
  organizations: string;
  templates: string;
  apiSendPerMin: string;
  apiGetPerMin: string;
  /** What the plan adds, under its limits on the card. */
  extras: string[];
}

export const BILLING_TERMS: { id: BillingTerm; label: string; suffix: string; months: number; discount: number }[] = [
  { id: "monthly", label: "Monthly", suffix: "/mo", months: 1, discount: 0 },
  { id: "quarterly", label: "Quarterly", suffix: "/qtr", months: 3, discount: 0.1 },
  { id: "annually", label: "Annually", suffix: "/yr", months: 12, discount: 0.2 },
];

export const MESSAGE_SIZE_LIMIT = "25 MB";
export const FILE_SIZE_LIMIT = "2 GB";
export const WEBHOOKS_PER_ACCOUNT = "10";

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    description: "Email on your own domain, with no credit card required.",
    monthly: 0,
    cta: "Sign Up Free",
    domains: "1",
    mailboxes: "3",
    storage: "550 MB",
    emailsPerDay: "100",
    aliases: "1",
    organizations: "1",
    templates: "10",
    apiSendPerMin: "30",
    apiGetPerMin: "60",
    extras: [
      "Webmail, SMTP & API access",
      "Calendar with inbox RSVP",
      "Tasks, Files & Airsend Meet",
      "Spam & phishing filtering",
    ],
  },
  startup: {
    id: "startup",
    name: "Startup",
    description: "More domains, mailboxes and room for a growing team.",
    monthly: 99,
    tag: "MOST POPULAR",
    cta: "Get Started with Startup",
    domains: "3",
    mailboxes: "10",
    storage: "1.2 GB",
    emailsPerDay: "300",
    aliases: "Unlimited",
    organizations: "1",
    templates: "25",
    apiSendPerMin: "60",
    apiGetPerMin: "120",
    extras: [
      "Everything in Free",
      "IMAP for Outlook, Apple Mail & more",
      "Auto-reply & forwarding rules",
      "Removable Airsend footer",
    ],
  },
  scaler: {
    id: "scaler",
    name: "Scaler",
    description: "Higher volume, team chat and full delivery logs.",
    monthly: 249,
    cta: "Upgrade to Scaler",
    domains: "10",
    mailboxes: "20",
    storage: "5 GB",
    emailsPerDay: "500",
    aliases: "Unlimited",
    organizations: "3",
    templates: "50",
    apiSendPerMin: "100",
    apiGetPerMin: "200",
    extras: [
      "Everything in Startup",
      "Workspace channels & direct messages",
      "Incoming & outgoing delivery logs",
      "Open & click tracking",
    ],
  },
  professional: {
    id: "professional",
    name: "Professional",
    description: "The complete suite for teams that run on email.",
    monthly: 599,
    tag: "PRO SUITE",
    cta: "Get Professional",
    domains: "25",
    mailboxes: "50",
    storage: "10 GB",
    emailsPerDay: "750",
    aliases: "Unlimited",
    organizations: "10",
    templates: "Unlimited",
    apiSendPerMin: "200",
    apiGetPerMin: "400",
    extras: [
      "Everything in Scaler",
      "Workspace voice channels",
      "Roles & permissions",
      "Priority support",
    ],
  },
  teams: {
    id: "teams",
    name: "Teams",
    description: "For larger teams that need more mailboxes and higher sending limits.",
    monthly: 1299,
    cta: "Get Teams",
    domains: "Unlimited",
    mailboxes: "100",
    storage: "15 GB",
    emailsPerDay: "1,000",
    aliases: "Unlimited",
    organizations: "Unlimited",
    templates: "Unlimited",
    apiSendPerMin: "300",
    apiGetPerMin: "600",
    extras: [
      "Everything in Professional",
      "Custom relay server",
      "Onboarding & migration help",
    ],
  },
};

/** The plans with a card of their own at the top of the page. */
export const CARD_PLANS: Plan[] = [PLANS.free, PLANS.startup, PLANS.scaler, PLANS.professional];

const count = (n: string, one: string, many: string) => `${n} ${n === "1" ? one : many}`;

/** The plan's limits as card lines. */
export const planLimits = (plan: Plan): string[] => [
  count(plan.domains, "domain", "domains"),
  count(plan.mailboxes, "mailbox", "mailboxes"),
  `${plan.storage} storage per mailbox`,
  `${plan.emailsPerDay} emails a day per mailbox`,
  `${count(plan.aliases, "alias", "aliases")} per mailbox`,
];

/** "₹29.90", "₹1,440": paise only when there are some. */
export const formatInr = (amount: number) =>
  `₹${amount.toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;

/** The price for a whole term, and what the same months cost billed monthly (null: nothing to strike through). */
export const priceFor = (plan: Plan, termId: BillingTerm): { price: number; was: number | null } => {
  const term = BILLING_TERMS.find((t) => t.id === termId) ?? BILLING_TERMS[0];
  if (plan.monthly === 0) return { price: 0, was: null };
  if (term.months === 1) return { price: plan.monthly, was: null };
  const full = plan.monthly * term.months;
  return { price: Math.floor(full * (1 - term.discount)), was: Math.round(full) };
};
