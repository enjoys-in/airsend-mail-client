import assert from "node:assert/strict";
import { TICKET_FILES, ticketFilesProblem } from "./support";

const file = (name: string, type: string, size: number) => {
  const f = new File([], name, { type });
  Object.defineProperty(f, "size", { value: size });
  return f;
};
// Screenshots and short recordings, as the API takes them (apiv2 SupportTicket.checkTicketFiles)
assert.equal(ticketFilesProblem([]), null);
assert.equal(ticketFilesProblem([file("a.png", "image/png", 1000), file("b.mp4", "video/mp4", 20 * 1024 * 1024)]), null);
assert.match(ticketFilesProblem([file("x.svg", "image/svg+xml", 10)])!, /only screenshots/);
assert.match(ticketFilesProblem([file("big.png", "image/png", TICKET_FILES.imageBytes + 1)])!, /larger than 10 MB/);
assert.match(ticketFilesProblem([file("big.webm", "video/webm", TICKET_FILES.videoBytes + 1)])!, /larger than 25 MB/);
assert.match(ticketFilesProblem([1, 2, 3, 4].map((i) => file(`${i}.png`, "image/png", 1)))!, /at most 3/);
assert.match(ticketFilesProblem([file("a.mp4", "video/mp4", 20 * 1024 * 1024), file("b.mp4", "video/mp4", 20 * 1024 * 1024)])!, /together/);
console.log("support.test: ok");
