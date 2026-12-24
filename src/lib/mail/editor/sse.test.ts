import assert from "node:assert/strict";
import { capThread, createSseParser, type ComposeEvent } from "./sse";

const run = (chunks: string[]) => {
  const events: ComposeEvent[] = [];
  const p = createSseParser((e) => events.push(e));
  chunks.forEach((c) => p.push(c));
  p.end();
  return events;
};

// events split anywhere across chunks, CRLF, keep-alive comments
assert.deepEqual(
  run([': ping\n\ndata: {"del', 'ta":"Hel"}\n\nda', 'ta: {"delta":"lo"}\r\n\r\n', ': ping\n\n', 'data: {"done":true,"truncated":false}\n\n']),
  [{ delta: "Hel" }, { delta: "lo" }, { done: true, truncated: false }]
);
// a final event without its blank line
assert.deepEqual(run(['data: {"error":{"code":"AI_TIMEOUT","message":"slow"}}']), [{ error: { code: "AI_TIMEOUT", message: "slow" } }]);
// junk lines are ignored
assert.deepEqual(run(["event: x\nid: 1\ndata: not json\n\n", 'data:{"delta":"a"}\n\n']), [{ delta: "a" }]);

// thread cap keeps the newest (first) part and cuts at a line break when it can
assert.equal(capThread("short", 10), "short");
const long = "line one\n".repeat(20);
const capped = capThread(long, 50);
assert.ok(capped.length <= 50 && long.startsWith(capped) && capped.endsWith("one"));

console.log("sse: ok");
