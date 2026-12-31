import assert from "node:assert/strict";
import { decodeEncodedWords, headerAddresses, isFromAddress, mailedByDomain, mailingList, nameAndAddress, replyToAddresses } from "./header-fields";

const mail = (headers: string) => `${headers}\r\n\r\nbody Return-Path: <x@body.example>\r\nReply-To: y@body.example`;

// mailedByDomain: the topmost Return-Path
assert.equal(mailedByDomain(mail("Return-Path: <bounce+123@mail.windscribe.com>\r\nFrom: Windscribe <noreply@windscribe.com>")), "mail.windscribe.com");
assert.equal(mailedByDomain(mail("Delivered-To: me@airsend.in\r\nReturn-Path: <a@B.Example>\r\nReturn-Path: <forged@evil.example>")), "b.example", "the topmost one");
assert.equal(mailedByDomain(mail("return-path:\r\n <a@folded.example>")), "folded.example", "folded");
assert.equal(mailedByDomain(mail("Return-Path: a@plain.example")), "plain.example");
assert.equal(mailedByDomain(mail("Return-Path: <>")), null, "null sender (a bounce)");
assert.equal(mailedByDomain(mail("From: a@b.example")), null, "none");
assert.equal(mailedByDomain("Subject: hi\r\n\r\nReturn-Path: <x@body.example>"), null, "not from the body");
assert.equal(mailedByDomain(undefined), null);

// replyToAddresses
assert.deepEqual(replyToAddresses(mail('Reply-To: "Support" <Help@Shop.example>, sales@shop.example')), ["help@shop.example", "sales@shop.example"]);
assert.deepEqual(replyToAddresses(mail("Reply-To:\r\n <a@folded.example>")), ["a@folded.example"]);
assert.deepEqual(replyToAddresses(mail("From: a@b.example")), [], "none");
assert.deepEqual(replyToAddresses("Subject: hi\r\n\r\nReply-To: y@body.example"), [], "not from the body");

// nameAndAddress
assert.deepEqual(nameAndAddress("Mullayam Singh <mullayam@saveit.in>"), { name: "Mullayam Singh", address: "mullayam@saveit.in" });
assert.deepEqual(nameAndAddress('"Windscribe" <noreply@windscribe.com>'), { name: "Windscribe", address: "noreply@windscribe.com" });
assert.deepEqual(nameAndAddress("<a@b.example>"), { name: "", address: "a@b.example" });
assert.deepEqual(nameAndAddress("a@b.example"), { name: "", address: "a@b.example" });
assert.deepEqual(nameAndAddress("a@b.example <a@b.example>"), { name: "", address: "a@b.example" });

// isFromAddress: the From address, any case; never for no account
assert.equal(isFromAddress("Mullayam <Mullayam@SaveIt.in>", "mullayam@saveit.in"), true);
assert.equal(isFromAddress("mullayam@saveit.in", "mullayam@saveit.in"), true);
assert.equal(isFromAddress("Other <other@saveit.in>", "mullayam@saveit.in"), false);
assert.equal(isFromAddress("x@saveit.in", ""), false);
assert.equal(isFromAddress(undefined, "a@b.example"), false);

// headerAddresses: To and Cc, as GitHub's notifications send them
const github = mail([
  "From: Someone <notifications@github.com>",
  "To: oraczen/scorpio-monorepo <scorpio-monorepo@noreply.github.com>",
  "Cc: Mullayam <mullayam06@gmail.com>,",
  " Comment <comment@noreply.github.com>, Author <author@noreply.github.com>",
  "List-ID: oraczen/scorpio-monorepo <scorpio-monorepo.oraczen.github.com>",
].join("\r\n"));
assert.deepEqual(headerAddresses(github, "to"), ["oraczen/scorpio-monorepo <scorpio-monorepo@noreply.github.com>"]);
assert.deepEqual(headerAddresses(github, "cc"), [
  "Mullayam <mullayam06@gmail.com>", "Comment <comment@noreply.github.com>", "Author <author@noreply.github.com>",
], "folded, several");
assert.deepEqual(headerAddresses(mail('To: "Singh, Mullayam" <m@a.example>, b@a.example'), "to"), ["Singh, Mullayam <m@a.example>", "b@a.example"], "a comma inside quotes");
assert.deepEqual(headerAddresses(mail("To: =?UTF-8?B?TcO8bGxlcg==?= <m@a.example>"), "to"), ["Müller <m@a.example>"], "encoded name (B)");
assert.deepEqual(headerAddresses(mail("Cc: =?ISO-8859-1?Q?Jos=E9_P?= <j@a.example>"), "cc"), ["José P <j@a.example>"], "encoded name (Q)");
assert.deepEqual(headerAddresses(mail("To: undisclosed-recipients:;"), "to"), [], "an empty group");
assert.deepEqual(headerAddresses(mail("To: team: a@a.example, b@a.example;"), "to"), ["a@a.example", "b@a.example"], "a group's members");
assert.deepEqual(headerAddresses(mail("To: a@a.example (Ann)"), "to"), ["a@a.example"], "a comment");
assert.deepEqual(headerAddresses(mail("From: a@b.example"), "cc"), [], "none");

// mailingList: List-Id
assert.equal(mailingList(github), "oraczen/scorpio-monorepo <scorpio-monorepo.oraczen.github.com>");
assert.equal(mailingList(mail("List-Id: <news.example.com>")), "news.example.com", "an id alone");
assert.equal(mailingList(mail('List-Id: "Weekly News" <weekly.example.com>')), "Weekly News <weekly.example.com>");
assert.equal(mailingList(mail("From: a@b.example")), null, "none");
assert.equal(decodeEncodedWords("=?UTF-8?Q?a?= =?UTF-8?Q?b?="), "ab", "spaces between encoded words drop");
assert.equal(decodeEncodedWords("=?bogus-charset?B?@@@?="), "=?bogus-charset?B?@@@?=", "undecodable stays");

console.log("header-fields.test: ok");
