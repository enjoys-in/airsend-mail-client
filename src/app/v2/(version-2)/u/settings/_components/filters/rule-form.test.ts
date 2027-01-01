import assert from "node:assert/strict";
import type { MailRule } from "@/lib/types/mail-rules";
import {
  bareAddress,
  describeRule,
  duplicateRule,
  emptyRuleForm,
  formToRule,
  moveItem,
  newAction,
  newCondition,
  ruleFormFromMessage,
  ruleToForm,
  validateRuleForm,
  type RuleForm,
} from "./rule-form";

const form = (patch: Partial<RuleForm>): RuleForm => ({ ...emptyRuleForm(), name: "R", ...patch });

// --- form → API ---------------------------------------------------------------------------------------------------

// A new rule has no id (the server assigns it); an edited one keeps it
assert.equal("id" in formToRule(form({ conditions: [{ ...newCondition("from"), value: "a@b.com" }] })), false);
assert.equal(formToRule(form({ id: "r1" })).id, "r1");

// Text conditions: trimmed, header name only for "header", case_sensitive only when on
assert.deepEqual(
  formToRule(
    form({
      match: "any",
      conditions: [
        { ...newCondition("subject"), op: "starts_with", value: "  Invoice " },
        { ...newCondition("header"), header: " List-Id ", op: "is", value: "news.example.com", caseSensitive: true },
        { ...newCondition("cc"), op: "not_contains", value: "boss@" },
      ],
    }),
  ).conditions,
  [
    { field: "subject", op: "starts_with", value: "Invoice" },
    { field: "header", op: "is", value: "news.example.com", header: "List-Id", case_sensitive: true },
    { field: "cc", op: "not_contains", value: "boss@" },
  ],
);
assert.equal(formToRule(form({})).match, "all");
assert.equal(formToRule(form({ match: "any" })).match, "any");

// Size goes out in bytes; has_attachment as "true" / "false"
assert.deepEqual(formToRule(form({ conditions: [{ ...newCondition("size"), op: "over", value: "2", unit: "MB" }] })).conditions, [
  { field: "size", op: "over", value: 2 * 1024 * 1024 },
]);
assert.deepEqual(formToRule(form({ conditions: [{ ...newCondition("size"), op: "under", value: "1.5", unit: "KB" }] })).conditions, [
  { field: "size", op: "under", value: 1536 },
]);
assert.deepEqual(formToRule(form({ conditions: [newCondition("has_attachment")] })).conditions, [{ field: "has_attachment", value: "true" }]);
assert.deepEqual(formToRule(form({ conditions: [{ ...newCondition("has_attachment"), value: "false" }] })).conditions, [
  { field: "has_attachment", value: "false" },
]);

// Actions: values mapped to the API's fields; "stop" becomes the rule's stop flag and isn't sent as an action
const actions = formToRule(
  form({
    actions: [
      newAction("stop"),
      { ...newAction("move"), value: "archive" },
      { ...newAction("label"), value: "work" },
      newAction("mark_read"),
      newAction("star"),
      newAction("important"),
      newAction("never_spam"),
      { ...newAction("forward"), value: " me@example.org " },
      { ...newAction("redirect"), value: "you@example.org", includeSpam: true },
      { ...newAction("auto_reply"), value: "Away", subject: " OOO ", intervalDays: "3" },
    ],
  }),
);
assert.equal(actions.stop, true);
assert.deepEqual(actions.actions, [
  { type: "move", folder: "archive" },
  { type: "label", label: "work" },
  { type: "mark_read" },
  { type: "star" },
  { type: "important" },
  { type: "never_spam" },
  { type: "forward", to: "me@example.org" },
  { type: "redirect", to: "you@example.org", include_spam: true },
  { type: "auto_reply", subject: "OOO", body: "Away", interval_days: 3 },
]);
assert.equal(formToRule(form({ actions: [newAction("trash")] })).stop, false);
assert.deepEqual(formToRule(form({ actions: [{ ...newAction("auto_reply"), value: "Hi" }] })).actions, [
  { type: "auto_reply", body: "Hi", interval_days: 7 },
]);

// --- API → form → API (edit keeps everything, also what the picker doesn't offer) --------------------------------

const saved: MailRule = {
  id: "abc",
  name: "Newsletters",
  enabled: false,
  match: "any",
  stop: true,
  conditions: [
    { field: "from", op: "ends_with", value: "@news.example.com" },
    { field: "header", header: "List-Id", op: "contains", value: "weekly", case_sensitive: true },
    { field: "size", op: "over", value: 5 * 1024 * 1024 },
    { field: "size", op: "under", value: 1536 },
    { field: "has_attachment", value: "false" },
  ],
  actions: [
    { type: "move", folder: "Newsletters" },
    { type: "add_flag", flag: "$News" },
    { type: "forward", to: "x@example.org", include_spam: true },
    { type: "auto_reply", body: "Thanks", interval_days: 14 },
  ],
};
const edited = ruleToForm(saved);
assert.equal(edited.actions.at(-1)?.type, "stop");
assert.equal(edited.conditions[2].unit, "MB");
assert.equal(edited.conditions[2].value, "5");
assert.equal(edited.conditions[3].unit, "KB");
assert.equal(edited.conditions[3].value, "1.5");
assert.deepEqual(formToRule(edited), saved);
assert.deepEqual(validateRuleForm(edited), {});

// A "stop" action from the server becomes the stop flag too
assert.equal(formToRule(ruleToForm({ ...saved, stop: false, actions: [{ type: "trash" }, { type: "stop" }] })).stop, true);
// A rule with no actions gets one empty row to fill in
assert.equal(ruleToForm({ ...saved, stop: false, actions: [] }).actions.length, 1);

// --- validation --------------------------------------------------------------------------------------------------

const ok = form({ conditions: [{ ...newCondition("from"), value: "a@b.com" }], actions: [newAction("mark_read")] });
assert.deepEqual(validateRuleForm(ok), {});
assert.equal(validateRuleForm({ ...ok, name: "  " }).name, "Give the rule a name");
assert.equal(validateRuleForm({ ...ok, name: "x".repeat(101) }).name !== undefined, true);
assert.equal(validateRuleForm(ok, ["r"]).name, "Another rule has this name");
assert.ok(validateRuleForm({ ...ok, conditions: [] }).conditions);
assert.ok(validateRuleForm({ ...ok, conditions: [newCondition("subject")] })["conditions.0"]);
assert.ok(validateRuleForm({ ...ok, conditions: [{ ...newCondition("header"), value: "x" }] })["conditions.0"]);
assert.ok(validateRuleForm({ ...ok, conditions: [{ ...newCondition("size"), value: "0" }] })["conditions.0"]);
assert.ok(validateRuleForm({ ...ok, conditions: [{ ...newCondition("size"), value: "abc" }] })["conditions.0"]);
assert.deepEqual(validateRuleForm({ ...ok, conditions: [newCondition("has_attachment")] }), {});
assert.ok(validateRuleForm({ ...ok, conditions: Array.from({ length: 21 }, () => ({ ...newCondition("to"), value: "x" })) }).conditions);

assert.ok(validateRuleForm({ ...ok, actions: [] }).actions);
assert.ok(validateRuleForm({ ...ok, actions: [newAction("stop")] }).actions);
assert.ok(validateRuleForm({ ...ok, actions: [newAction("move")] })["actions.0"]); // no folder
assert.ok(validateRuleForm({ ...ok, actions: [{ ...newAction("move"), value: "archive" }, newAction("trash")] }).actions);
assert.ok(validateRuleForm({ ...ok, actions: [newAction("spam"), newAction("never_spam")] }).actions);
assert.ok(validateRuleForm({ ...ok, actions: [newAction("mark_read"), newAction("mark_unread")] }).actions);
assert.ok(validateRuleForm({ ...ok, actions: [{ ...newAction("redirect"), value: "a@b.co" }, { ...newAction("move"), value: "archive" }] }).actions);
assert.deepEqual(validateRuleForm({ ...ok, actions: [{ ...newAction("redirect"), value: "a@b.co" }, newAction("trash")] }), {});

// forward: a valid address, at most 3 forward/redirect targets, no address twice
for (const bad of ["", "nope", "a@b", "a b@c.com", "<a@b.com>"])
  assert.ok(validateRuleForm({ ...ok, actions: [{ ...newAction("forward"), value: bad }] })["actions.0"], bad);
assert.deepEqual(validateRuleForm({ ...ok, actions: [{ ...newAction("forward"), value: "first.last+tag@sub.example.co.in" }] }), {});
const fwd = (to: string) => ({ ...newAction("forward"), value: to });
assert.deepEqual(validateRuleForm({ ...ok, actions: [fwd("a@x.com"), fwd("b@x.com"), fwd("c@x.com")] }), {});
assert.ok(validateRuleForm({ ...ok, actions: [fwd("a@x.com"), fwd("b@x.com"), fwd("c@x.com"), fwd("d@x.com")] }).actions);
assert.equal(validateRuleForm({ ...ok, actions: [fwd("a@x.com"), fwd("A@x.com ")] })["actions.1"], "This address is already in the rule");

// auto-reply: text and an interval of 1–30 days
assert.ok(validateRuleForm({ ...ok, actions: [newAction("auto_reply")] })["actions.0"]);
assert.ok(validateRuleForm({ ...ok, actions: [{ ...newAction("auto_reply"), value: "x", intervalDays: "31" }] })["actions.0"]);
assert.ok(validateRuleForm({ ...ok, actions: [{ ...newAction("auto_reply"), value: "x", intervalDays: "0" }] })["actions.0"]);
assert.deepEqual(validateRuleForm({ ...ok, actions: [{ ...newAction("auto_reply"), value: "x", intervalDays: "30" }] }), {});

// --- create from a message, duplicate, describe, reorder ---------------------------------------------------------

assert.equal(bareAddress("Ann Lee <ann@example.com>"), "ann@example.com");
assert.equal(bareAddress(" ann@example.com "), "ann@example.com");
const fromMessage = ruleFormFromMessage("Ann <ann@example.com>", " Weekly report ");
assert.equal(fromMessage.name, "Mail from ann@example.com");
assert.deepEqual(
  formToRule({ ...fromMessage, actions: [newAction("star")] }).conditions,
  [
    { field: "from", op: "is", value: "ann@example.com" },
    { field: "subject", op: "contains", value: "Weekly report" },
  ],
);
assert.equal(ruleFormFromMessage(null, "Hi").name, "Subject: Hi");
assert.equal(ruleFormFromMessage(null, null).conditions.length, 1); // the empty starter row

const copy = duplicateRule(saved, ["Newsletters", "Newsletters (copy)"]);
assert.equal(copy.name, "Newsletters (copy 2)");
assert.equal("id" in copy, false);
assert.deepEqual(copy.conditions, saved.conditions);
assert.notEqual(copy.conditions[0], saved.conditions[0]); // a copy, not the same objects

assert.equal(
  describeRule(saved, (p) => (p === "Newsletters" ? "News" : p)),
  'If from ends with "@news.example.com" or header "List-Id" contains "weekly" (match case) or size is over 5 MB or size is under 1.5 KB or has no attachment: move to News, add flag $News, forward a copy to x@example.org, auto-reply, then stop',
);
// An organization member isn't shown forwards (their admin manages forwarding)
assert.equal(
  describeRule(saved, (p) => (p === "Newsletters" ? "News" : p), { hideForwards: true }),
  'If from ends with "@news.example.com" or header "List-Id" contains "weekly" (match case) or size is over 5 MB or size is under 1.5 KB or has no attachment: move to News, add flag $News, auto-reply, then stop',
);
assert.equal(
  describeRule({ ...saved, stop: false, actions: [{ type: "redirect", to: "x@example.org" }] }, undefined, { hideForwards: true }).endsWith(": what your organization admin set"),
  true,
);

assert.deepEqual(moveItem(["a", "b", "c", "d"], 0, 2), ["b", "c", "a", "d"]);
assert.deepEqual(moveItem(["a", "b", "c", "d"], 3, 0), ["d", "a", "b", "c"]);
const same = ["a", "b"];
assert.equal(moveItem(same, 1, 1), same);
assert.equal(moveItem(same, -1, 0), same);

console.log("rule-form: all cases passed");
