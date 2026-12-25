// A polling loop for presence: one run at a time, backoff on failure, nothing while the tab is hidden, and "something
// changed" pokes coalesced into one run. Pure (timers and visibility are injected) so it can be tested.

export interface PollerClock {
  now: () => number;
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
}

export interface PollerOptions {
  /** One poll; resolves true when it reached a server (false counts as a failure for the backoff). */
  run: () => Promise<boolean>;
  intervalMs: number;
  /** Cap of the failure backoff. */
  maxBackoffMs?: number;
  /** Pokes closer together than this are merged into one run. */
  minGapMs?: number;
  isHidden?: () => boolean;
  clock?: PollerClock;
}

export interface Poller {
  /** Starts polling (the first run is on the next tick, so a mount that is undone at once costs nothing). */
  start: () => void;
  stop: () => void;
  /** Something changed (a WebSocket roster event, the user asked): run soon, merged with other pokes. */
  poke: () => void;
  /** The tab became visible again: run now if the last result is older than the interval. */
  resume: () => void;
  setInterval: (ms: number) => void;
}

const realClock: PollerClock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

export function createPoller(opts: PollerOptions): Poller {
  const clock = opts.clock ?? realClock;
  const hidden = opts.isHidden ?? (() => typeof document !== "undefined" && document.visibilityState === "hidden");
  const maxBackoff = opts.maxBackoffMs ?? 120_000;
  const minGap = opts.minGapMs ?? 2_000;
  let interval = opts.intervalMs;
  let running = false;
  let inFlight = false;
  let poked = false;
  let failures = 0;
  let lastRun = -Infinity;
  let timer: unknown = null;
  let dueAt = Infinity;

  const clear = () => {
    if (timer !== null) clock.clearTimeout(timer);
    timer = null;
    dueAt = Infinity;
  };

  /** Run at `at` unless something earlier is already scheduled. */
  const scheduleAt = (at: number) => {
    if (!running || at >= dueAt) return;
    clear();
    dueAt = at;
    timer = clock.setTimeout(() => {
      timer = null;
      dueAt = Infinity;
      void tick();
    }, Math.max(0, at - clock.now()));
  };

  const nextDelay = () => Math.min(interval * 2 ** failures, maxBackoff);

  async function tick() {
    if (!running) return;
    if (hidden()) return; // paused: resume() picks it up when the tab is visible again
    if (inFlight) {
      poked = true;
      return;
    }
    inFlight = true;
    poked = false;
    lastRun = clock.now();
    let ok = false;
    try {
      ok = await opts.run();
    } catch {
      ok = false;
    }
    inFlight = false;
    if (!running) return;
    failures = ok ? 0 : failures + 1;
    if (poked) scheduleAt(Math.max(clock.now(), lastRun + minGap));
    else scheduleAt(clock.now() + nextDelay());
  }

  return {
    start() {
      if (running) return;
      running = true;
      scheduleAt(clock.now());
    },
    stop() {
      running = false;
      poked = false;
      clear();
    },
    poke() {
      if (!running || hidden()) return;
      if (inFlight) {
        poked = true;
        return;
      }
      scheduleAt(Math.max(clock.now(), lastRun + minGap));
    },
    resume() {
      if (!running || hidden()) return;
      scheduleAt(Math.max(clock.now(), lastRun + nextDelay()));
    },
    setInterval(ms: number) {
      if (ms === interval) return;
      interval = ms;
      if (!running || inFlight) return;
      // Re-plan the next run on the new interval.
      clear();
      scheduleAt(Math.max(clock.now(), lastRun + nextDelay()));
    },
  };
}
