import assert from "node:assert/strict";
import { aiShouldAnswer, matchesKeyword, parseSupportEvent } from "./support-ai";
import { supportKeywords } from "./support-knowledge";

const routes = supportKeywords();
// what a topic or form already answers is not sent to the assistant
assert.equal(matchesKeyword("How do I set up DKIM?", routes), true);
assert.equal(matchesKeyword("I want to report a bug", routes), true);
assert.equal(matchesKeyword("Can I change the language of the interface?", routes), false);
const user = (text: string, extra: Record<string, unknown> = {}) => ({ sender: "user" as const, text, ...extra });
assert.equal(aiShouldAnswer(user("Can I change the language of the interface?"), routes), true);
assert.equal(aiShouldAnswer(user("Hello!"), routes), false, "greetings have their own answer");
assert.equal(aiShouldAnswer(user("thanks"), routes), false);
assert.equal(aiShouldAnswer(user("/bug"), routes), false, "slash commands");
assert.equal(aiShouldAnswer(user("Where are my SPF records?"), routes), false, "a topic answers it");
assert.equal(aiShouldAnswer(user("Can I change the language?", { formData: { a: 1 } }), routes), false, "a form's answers");
assert.equal(aiShouldAnswer({ sender: "bot", text: "Can I change the language?" }, routes), false);
assert.equal(aiShouldAnswer(user("Can I change the language?"), routes, true), false, "a live agent answers");
// the API's events
assert.deepEqual(parseSupportEvent({ event: "message", data: '{"delta":"Hi"}' }), { type: "delta", text: "Hi" });
assert.deepEqual(parseSupportEvent({ event: "message", data: '{"done":true,"usage":{}}' }), { type: "done" });
assert.deepEqual(parseSupportEvent({ event: "message", data: '{"error":{"code":"AI_ERROR","message":"Failed"}}' }), { type: "error", message: "Failed" });
assert.equal(parseSupportEvent({ event: "message", data: "not json" }), null);
// with the assistant on, the catch-all routes give way (SupportChat drops priority < 0)
const withAi = routes.filter((r) => (r.priority ?? 0) >= 0);
assert.equal(aiShouldAnswer(user("How to change the interface language? Any docs?"), routes), false);
assert.equal(aiShouldAnswer(user("How to change the interface language? Any docs?"), withAi), true);
console.log("support-ai.test: ok");
