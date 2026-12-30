import assert from "node:assert/strict";
import { canUnsubscribe, categoryOf, isVerifiedSender, isCategorizedFolder, readCategory, readCategoryMode, withCategory } from "./mail-categories";

// categoryOf: the category tag, labels ignored; none is Primary
assert.equal(categoryOf(["personal", "work", "category:social"]), "social");
assert.equal(categoryOf(["category:promotions"]), "promotions");
assert.equal(categoryOf(["personal"]), "primary");
assert.equal(categoryOf(undefined), "primary");
assert.equal(categoryOf(["category:forums"]), "primary", "an unknown category is Primary");
assert.equal(categoryOf(["category:primary"]), "primary");

// withCategory: replaces the category, keeps labels and their order
assert.deepEqual(withCategory(["personal", "work", "category:social"], "updates"), ["personal", "work", "category:updates"]);
assert.deepEqual(withCategory(["personal", "category:promotions"], "primary"), ["personal", "category:primary"], "Primary is a tag too: sorted");
assert.deepEqual(withCategory(null, "social"), ["category:social"]);

// readCategory / readCategoryMode: unknown values fall back to the defaults
assert.equal(readCategory("social"), "social");
assert.equal(readCategory("nope"), "primary");
assert.equal(readCategoryMode("tabs"), "tabs");
assert.equal(readCategoryMode("off"), "off");
assert.equal(readCategoryMode(undefined), "chips", "chips by default");

assert.equal(isCategorizedFolder("Inbox"), true);
assert.equal(isCategorizedFolder("sent"), false);

assert.equal(canUnsubscribe(["personal", "list:unsubscribe"]), true);
assert.equal(canUnsubscribe(["personal"]), false);

// isVerifiedSender: the DMARC pass tag, never in spam
assert.equal(isVerifiedSender(["personal", "auth:dmarc-pass"]), true);
assert.equal(isVerifiedSender(["personal", "auth:dmarc-pass"], true), false, "not in spam");
assert.equal(isVerifiedSender(["personal"]), false);
assert.equal(isVerifiedSender(undefined), false);

console.log("mail-categories.test: ok");
