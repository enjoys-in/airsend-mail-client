import assert from "node:assert/strict";
import { createPoller, type PollerClock } from "./poller";

/** A fake clock: timers run when `advance` passes them. */
function fakeClock() {
  let t = 0;
  let seq = 0;
  const timers = new Map<number, { at: number; fn: () => void }>();
  const clock: PollerClock = {
    now: () => t,
    setTimeout: (fn, ms) => {
      const id = ++seq;
      timers.set(id, { at: t + ms, fn });
      return id;
    },
    clearTimeout: (h) => void timers.delete(h as number),
  };
  const flush = () => new Promise((r) => setImmediate(r));
  async function advance(ms: number) {
    const end = t + ms;
    for (;;) {
      const next = [...timers.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > end) break;
      timers.delete(next[0]);
      t = next[1].at;
      next[1].fn();
      await flush();
      await flush();
    }
    t = end;
    await flush();
  }
  return { clock, advance, pending: () => timers.size };
}

async function main() {
  // the rate: one run at start, then one per interval
  {
    const c = fakeClock();
    let runs = 0;
    const p = createPoller({ run: async () => (runs++, true), intervalMs: 15_000, clock: c.clock, isHidden: () => false });
    p.start();
    await c.advance(0);
    assert.equal(runs, 1);
    await c.advance(60_000);
    assert.equal(runs, 5, "1 + 4 in a minute at 15 s");
    p.stop();
    await c.advance(60_000);
    assert.equal(runs, 5, "nothing after stop");
    assert.equal(c.pending(), 0);
  }

  // start + stop in the same tick (StrictMode's double mount, a quick re-mount): one request, not two
  {
    const c = fakeClock();
    let runs = 0;
    const p = createPoller({ run: async () => (runs++, true), intervalMs: 15_000, clock: c.clock, isHidden: () => false });
    p.start();
    p.stop();
    p.start();
    await c.advance(0);
    assert.equal(runs, 1);
    p.stop();
  }

  // hidden tab: no requests and no timer; visible again: one run (the last one is old), then the normal rate
  {
    const c = fakeClock();
    let hidden = false;
    let runs = 0;
    const p = createPoller({ run: async () => (runs++, true), intervalMs: 15_000, clock: c.clock, isHidden: () => hidden });
    p.start();
    await c.advance(0);
    hidden = true;
    await c.advance(10 * 60_000);
    assert.equal(runs, 1, "nothing while hidden");
    assert.equal(c.pending(), 0, "no timer left ticking while hidden");
    hidden = false;
    p.resume();
    await c.advance(0);
    assert.equal(runs, 2);
    await c.advance(15_000);
    assert.equal(runs, 3);
    p.stop();
  }

  // failures back off: 30, 60, 120 (cap), 120 ...
  {
    const c = fakeClock();
    const at: number[] = [];
    const p = createPoller({
      run: async () => (at.push(c.clock.now()), false),
      intervalMs: 15_000,
      maxBackoffMs: 120_000,
      clock: c.clock,
      isHidden: () => false,
    });
    p.start();
    await c.advance(500_000);
    const gaps = at.slice(1).map((x, i) => x - at[i]);
    assert.deepEqual(gaps.slice(0, 4), [30_000, 60_000, 120_000, 120_000]);
    p.stop();
  }

  // a burst of pokes (WebSocket roster changes) is one run, not one each
  {
    const c = fakeClock();
    let runs = 0;
    const p = createPoller({ run: async () => (runs++, true), intervalMs: 30_000, minGapMs: 2_000, clock: c.clock, isHidden: () => false });
    p.start();
    await c.advance(0);
    for (let i = 0; i < 10; i++) p.poke();
    await c.advance(1_000);
    assert.equal(runs, 1, "within the min gap: waits");
    await c.advance(1_000);
    assert.equal(runs, 2, "then one run for the whole burst");
    await c.advance(29_999);
    assert.equal(runs, 2);
    await c.advance(1);
    assert.equal(runs, 3, "and the interval restarts from that run");
    p.stop();
  }

  // never two runs at once
  {
    const c = fakeClock();
    let concurrent = 0;
    let max = 0;
    const releases: (() => void)[] = [];
    const p = createPoller({
      run: () =>
        new Promise<boolean>((resolve) => {
          concurrent++;
          max = Math.max(max, concurrent);
          releases.push(() => {
            concurrent--;
            resolve(true);
          });
        }),
      intervalMs: 1_000,
      clock: c.clock,
      isHidden: () => false,
    });
    p.start();
    await c.advance(0);
    p.poke();
    p.poke();
    await c.advance(5_000);
    assert.equal(max, 1);
    p.stop();
    releases.forEach((r) => r());
  }

  console.log("presence poller: all cases passed");
}

void main().catch((e) => {
  console.error(e);
  process.exit(1);
});
