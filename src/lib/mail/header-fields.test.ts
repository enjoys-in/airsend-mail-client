import assert from "node:assert/strict";
import { isFromAddress, mailedByDomain, nameAndAddress, replyToAddresses } from "./header-fields";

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

console.log("header-fields.test: ok");
