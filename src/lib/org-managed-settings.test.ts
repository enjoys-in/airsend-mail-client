// Run: npx tsx src/lib/org-managed-settings.test.ts
import assert from "node:assert/strict"
import { memberMayWriteSetting } from "./org-managed-settings"

// The member's own columns
for (const column of ["personalization", "signatures", "composing", "folders_settings", "blocked_recepient_domain", "allowed_senders", "blocked_sent_domain"]) {
  assert.equal(memberMayWriteSetting(column, {}, undefined), true, column)
  assert.equal(memberMayWriteSetting(`settings.${column}`, {}, undefined), true, `settings.${column}`)
}

// The admin's columns, whatever is sent
for (const column of ["notifications", "user", "security", "smtp_config", "imap_config", "auto_reply", "vacationSender", "auto_sync", "encryption", "forwarding_rules", "catch_emails", "org_limits"]) {
  assert.equal(memberMayWriteSetting(column, {}, {}), false, column)
}
assert.equal(memberMayWriteSetting("settings.imap_config.enable_imap", true, undefined), false)

// Aliases: only when the admin lets the member add them
assert.equal(memberMayWriteSetting("aliases", ["a@org.test"], [], { aliasesAllowed: true }), true)
assert.equal(memberMayWriteSetting("aliases", ["a@org.test"], [], { aliasesAllowed: false }), false)
assert.equal(memberMayWriteSetting("aliases", ["a@org.test"], []), false)

// Shared columns: the member's keys change, the admin's keys stay as stored
const privacy = { autoShowImages: false, block_email_tracking: true, trusted_image_senders: [] as string[] }
assert.equal(memberMayWriteSetting("email_privacy", { ...privacy, trusted_image_senders: ["a@b.test"] }, privacy), true)
assert.equal(memberMayWriteSetting("email_privacy", { ...privacy, show_sender_favicon: true }, privacy), true)
assert.equal(memberMayWriteSetting("email_privacy", { ...privacy, autoShowImages: true }, privacy), false)
assert.equal(memberMayWriteSetting("email_privacy", { ...privacy, block_email_tracking: false }, privacy), false)
assert.equal(memberMayWriteSetting("email_privacy", { trusted_image_senders: ["a@b.test"] }, privacy), true, "admin keys left out")

const display = { showMeetings: true, showRightSidebar: true, showCalendar: true, showQuota: true, settings: true }
assert.equal(memberMayWriteSetting("display", { ...display, settings: false }, display), true)
assert.equal(memberMayWriteSetting("display", { ...display, showRightSidebar: false }, display), false)

const email = { keepMessages: true, email_footer: { footer_enabled: false, footer_text: null }, blocked_action: "spam" }
assert.equal(memberMayWriteSetting("email_settings", { ...email, blocked_action: "bounce" }, email), true)
assert.equal(memberMayWriteSetting("email_settings", { ...email, email_footer: { footer_enabled: true, footer_text: "x" } }, email), false)
assert.equal(memberMayWriteSetting("email_settings", { ...email, monthly_limit: 5 }, { ...email, monthly_limit: 1000 }), false)
assert.equal(memberMayWriteSetting("settings.email_settings.blocked_action", "bounce", email), true)
assert.equal(memberMayWriteSetting("settings.email_settings.keepMessages", false, email), false)

const calendar = { enable_calender: true, calender_sync_interval: 60, notifications: true, sharing: false, config: [] }
assert.equal(memberMayWriteSetting("calender_config", { ...calendar, config: [{ calendar_id: "1" }], contacts: { enabled: true } }, calendar), true)
assert.equal(memberMayWriteSetting("calender_config", { ...calendar, sharing: true }, calendar), false)
// Nothing stored yet: nothing of the admin's to compare with
assert.equal(memberMayWriteSetting("calender_config", { ...calendar, config: [] }, undefined), true)

// A shared column that is not an object
assert.equal(memberMayWriteSetting("display", null, display), false)
assert.equal(memberMayWriteSetting("display", [], display), false)

console.log("org-managed-settings: ok")
