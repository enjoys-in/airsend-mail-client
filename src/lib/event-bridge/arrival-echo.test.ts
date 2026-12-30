import assert from "node:assert/strict";
import { isArrivalEcho } from "./arrival-echo";

// The IMAP server's echo of new mail: source imap, nothing more in the payload
assert.equal(isArrivalEcho({ source: "imap", payload: { folder: "inbox", messageId: "a" } }), true);
// An IMAP client's APPEND: a mail the web has not seen
assert.equal(isArrivalEcho({ source: "imap", payload: { folder: "sent", messageId: "b", source: "imap.append" } }), false);
// The web's own events
assert.equal(isArrivalEcho({ source: "web", payload: { folder: "inbox" } }), false);
assert.equal(isArrivalEcho(null), false);

console.log("arrival-echo.test: ok");
