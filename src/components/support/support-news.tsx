"use client";

import type { HomeScreenContext } from "@enjoys/react-chatbot-plugin";
import { useEffect, useState } from "react";
import { APP_VERSION, RELEASE_HIGHLIGHT } from "@/constants/version";

// The News tab and the home screen's announcement: the closing notice, then the latest releases from the public
// changelog (src/app/(extra)/change-logs/data.ts), loaded only when the tab opens.

export const ANNOUNCEMENT = {
  title: "Airsend Mail is closing soon",
  description: "Development is complete and the project will be archived. Tap for details and what's new.",
};

interface Release {
  date: string;
  versionNumber: string;
  improvements: string[];
}

const LATEST = 3;

function useReleases(): Release[] | null {
  const [releases, setReleases] = useState<Release[] | null>(null);
  useEffect(() => {
    let live = true;
    import("@/app/(extra)/change-logs/data").then(
      ({ CHANGE_LOGS }) => live && setReleases((CHANGE_LOGS as Release[]).slice(0, LATEST)),
      () => live && setReleases([]),
    );
    return () => {
      live = false;
    };
  }, []);
  return releases;
}

/** "AI Connectors — Use your …" → title and body. */
function splitItem(item: string): [string, string] {
  const i = item.indexOf(" — ");
  return i > 0 ? [item.slice(0, i), item.slice(i + 3)] : [item, ""];
}

const card = "rounded-xl border border-[var(--cb-border)] p-3";

function News({ onAsk }: { onAsk?: () => void }) {
  const releases = useReleases();
  return (
    <div className="grid gap-3 p-4 text-[var(--cb-ink)]">
      <section className={card} aria-labelledby="support-news-closing">
        <h3 id="support-news-closing" className="m-0 text-sm font-semibold">
          📦 {ANNOUNCEMENT.title}
        </h3>
        <p className="mb-0 mt-1 text-[13px] text-[var(--cb-ink-muted)]">
          Running it needs heavy infrastructure, so development is complete and the project will be archived: no new
          features or updates are planned. You can keep using it until it closes.
        </p>
        {onAsk && (
          <button
            type="button"
            onClick={onAsk}
            className="mt-2 rounded-lg border border-[var(--cb-border)] px-3 py-1.5 text-[13px] hover:bg-[var(--cb-hover)] focus-visible:outline-2 focus-visible:outline-[var(--cb-primary)]"
          >
            Ask about this
          </button>
        )}
      </section>

      <h3 className="m-0 text-[15px] font-semibold">What&apos;s new</h3>
      <p className="m-0 text-[13px] text-[var(--cb-ink-muted)]">
        You&apos;re on version {APP_VERSION}: {RELEASE_HIGHLIGHT}.
      </p>
      {releases === null ? (
        <p className="m-0 text-[13px] text-[var(--cb-ink-muted)]" role="status">
          Loading…
        </p>
      ) : (
        releases.map((r) => (
          <section key={r.versionNumber} className={card} aria-label={`Version ${r.versionNumber}`}>
            <p className="m-0 text-xs text-[var(--cb-ink-muted)]">
              {r.versionNumber} · {r.date}
            </p>
            <ul className="mb-0 mt-1.5 grid list-none gap-1.5 p-0">
              {r.improvements.slice(0, 4).map((item) => {
                const [title, body] = splitItem(item);
                return (
                  <li key={item} className="text-[13px]">
                    <strong>{title}</strong>
                    {body && <span className="text-[var(--cb-ink-muted)]">: {body}</span>}
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
      <a
        className="text-[13px] text-[var(--cb-primary)] underline"
        href={`${typeof window === "undefined" ? "" : window.location.origin}/change-logs`}
        target="_blank"
        rel="noreferrer"
      >
        Full changelog
      </a>
    </div>
  );
}

/** The News tab. */
export function NewsTab({ sendMessage }: HomeScreenContext) {
  return (
    <div className="cb-scrollbar min-h-0 flex-1 overflow-y-auto">
      <News onAsk={() => sendMessage("What does closing mean for my account?")} />
    </div>
  );
}

/** The same news as a page over the home screen (from its announcement card). */
export function NewsPage() {
  return <News />;
}
