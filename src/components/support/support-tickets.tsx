"use client";

import { RatingCard, type HomeScreenContext } from "@enjoys/react-chatbot-plugin";
import { useCallback, useEffect, useState, type ComponentType } from "react";
import { ChevronDown, Paperclip, RefreshCw, Ticket } from "lucide-react";
import { fetchMyTickets, rateSupport, type SupportTicket, type TicketStatus } from "@/lib/support";

// The support chat's "My tickets" tab: the tickets this account sent from the chat's forms (GET
// /api/v1/support/tickets), newest first, with their status and the team's replies. Loaded when the tab opens. An
// answered ticket asks for a 1-5 rating of the answer (POST /api/v1/support/ratings), once.

const STATUS: Record<TicketStatus, { label: string; className: string }> = {
  open: { label: "Open", className: "bg-[color-mix(in_srgb,#6d55c7_14%,transparent)] text-[#6d55c7] dark:bg-[color-mix(in_srgb,#9580ff_18%,transparent)] dark:text-[#b2a1ff]" },
  answered: { label: "Answered", className: "bg-[color-mix(in_srgb,#16a34a_16%,transparent)] text-[#15803d]" },
  closed: { label: "Closed", className: "bg-[var(--cb-hover)] text-[var(--cb-ink-muted)]" },
};

const card = "rounded-xl border border-[var(--cb-border)] bg-[var(--cb-bg)]";
const muted = "text-[var(--cb-ink-muted)]";

const day = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
};

type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "unavailable" } | { kind: "ready"; items: SupportTicket[] };

const LABELS = ["Poor", "Fair", "Good", "Very good", "Excellent"];

/** The rating of an answered ticket: the card until rated (or skipped here), then what was given. */
function TicketRating({ t }: { t: SupportTicket }) {
  const [given, setGiven] = useState(t.rating ?? null);
  const [skipped, setSkipped] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (t.rating === undefined || t.replies.length === 0 || skipped) return null; // an older API, or nothing to rate
  if (given) {
    return (
      <p className={`m-0 text-xs ${muted}`}>
        You rated the answer {given.score}/5{given.comment ? `: “${given.comment}”` : ""}.
      </p>
    );
  }
  return (
    <div className="grid gap-1">
      <p className="m-0 text-xs font-medium">How was our answer?</p>
      <RatingCard
        labels={LABELS}
        allowComment
        commentPlaceholder="Anything we could do better? (optional)"
        submitLabel="Send rating"
        onSubmit={(score, comment) => {
          setError(null);
          rateSupport(t.ref, score, comment).then(
            () => setGiven({ score, comment: comment?.trim() || null, at: new Date().toISOString() }),
            (e: unknown) => setError(e instanceof Error ? e.message : "The rating was not saved"),
          );
        }}
        onSkip={() => setSkipped(true)}
      />
      {error && (
        <p className="m-0 text-xs text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function TicketRow({ t }: { t: SupportTicket }) {
  const [open, setOpen] = useState(false);
  const status = STATUS[t.status] ?? STATUS.open;
  return (
    <li className={card}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-start gap-2 rounded-xl px-3 py-2.5 text-left hover:bg-[var(--cb-hover)] focus-visible:outline-2 focus-visible:outline-[var(--cb-primary)]"
      >
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className={`text-[11px] font-semibold ${muted}`}>{t.ref}</span>
            <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${status.className}`}>{status.label}</span>
            {t.attachments.length > 0 && <Paperclip className={`size-3 ${muted}`} aria-label={`${t.attachments.length} attached`} />}
          </span>
          <span className="mt-0.5 block truncate text-[13px] font-medium text-[var(--cb-ink)]">{t.subject}</span>
        </span>
        <span className={`shrink-0 text-[11px] ${muted}`}>{day(t.created_at)}</span>
        <ChevronDown className={`mt-0.5 size-4 shrink-0 transition-transform ${muted} ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="grid gap-2 border-t border-[var(--cb-border)] px-3 py-2.5 text-[13px] text-[var(--cb-ink)]">
          <p className="m-0 whitespace-pre-wrap break-words">{t.description}</p>
          {t.attachments.length > 0 && (
            <p className={`m-0 text-xs ${muted}`}>Attached: {t.attachments.map((a) => a.filename).join(", ")}</p>
          )}
          {t.replies.length === 0 ? (
            <p className={`m-0 text-xs ${muted}`}>
              {t.status === "closed" ? "Closed without a reply here." : "Our team usually replies within a day, by email and here."}
            </p>
          ) : (
            t.replies.map((r, i) => (
              <div key={`${r.at}-${i}`} className="rounded-lg bg-[var(--cb-hover)] px-2.5 py-2">
                <p className={`m-0 mb-1 text-[11px] font-semibold ${muted}`}>AirSend Support · {day(r.at)}</p>
                <p className="m-0 whitespace-pre-wrap break-words">{r.body}</p>
              </div>
            ))
          )}
          {t.status !== "open" && <TicketRating t={t} />}
        </div>
      )}
    </li>
  );
}

function makeTicketsTab(signedIn: boolean): ComponentType<HomeScreenContext> {
  return function MyTicketsTab({ goToStep }: HomeScreenContext) {
    const [state, setState] = useState<State>({ kind: "loading" });
    const load = useCallback(() => {
      setState({ kind: "loading" });
      fetchMyTickets().then(
        (items) => setState(items === null ? { kind: "unavailable" } : { kind: "ready", items }),
        (e: unknown) => setState({ kind: "error", message: e instanceof Error ? e.message : "Could not load your tickets" }),
      );
    }, []);
    useEffect(() => {
      if (signedIn) load();
    }, [load]);

    const newTicket = () => goToStep("human");
    let content: React.ReactNode;
    if (!signedIn) {
      content = <p className={`m-0 text-[13px] ${muted}`}>Sign in to AirSend to see the tickets you sent and their status.</p>;
    } else if (state.kind === "loading") {
      content = (
        <p className={`m-0 text-[13px] ${muted}`} role="status">
          Loading…
        </p>
      );
    } else if (state.kind === "error") {
      content = (
        <p className="m-0 text-[13px] text-red-600" role="alert">
          {state.message}
        </p>
      );
    } else if (state.kind === "unavailable") {
      content = <p className={`m-0 text-[13px] ${muted}`}>Ticket history isn&apos;t available on this server yet. Our replies come by email.</p>;
    } else if (state.items.length === 0) {
      content = <p className={`m-0 text-[13px] ${muted}`}>No tickets yet. Report a bug or contact us, and they show up here with their status.</p>;
    } else {
      content = (
        <ul className="m-0 grid list-none gap-2 p-0">
          {state.items.map((t) => (
            <TicketRow key={t.id} t={t} />
          ))}
        </ul>
      );
    }

    return (
      <div className="cb-scrollbar min-h-0 flex-1 overflow-y-auto">
        <div className="grid gap-3 p-4 text-[var(--cb-ink)]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="m-0 flex items-center gap-2 text-[15px] font-semibold">
              <Ticket className="size-4" aria-hidden /> My tickets
            </h3>
            {signedIn && (
              <button
                type="button"
                onClick={load}
                disabled={state.kind === "loading"}
                className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-[var(--cb-primary)] hover:bg-[var(--cb-hover)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[var(--cb-primary)]`}
              >
                <RefreshCw className={`size-3 ${state.kind === "loading" ? "animate-spin" : ""}`} aria-hidden /> Refresh
              </button>
            )}
          </div>
          {content}
          {signedIn && (
            <button
              type="button"
              onClick={newTicket}
              className="justify-self-start rounded-lg border border-[var(--cb-border)] px-3 py-1.5 text-[13px] hover:bg-[var(--cb-hover)] focus-visible:outline-2 focus-visible:outline-[var(--cb-primary)]"
            >
              New ticket
            </button>
          )}
        </div>
      </div>
    );
  };
}

const tabs = new Map<boolean, ComponentType<HomeScreenContext>>();
/** The tab's component for a signed-in (or signed-out) visitor; stable, so the tab keeps its state across renders. */
export function ticketsTab(signedIn: boolean): ComponentType<HomeScreenContext> {
  let tab = tabs.get(signedIn);
  if (!tab) tabs.set(signedIn, (tab = makeTicketsTab(signedIn)));
  return tab;
}
