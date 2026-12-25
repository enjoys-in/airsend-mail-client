import assert from "node:assert/strict";
import { IMAP_SMTP_DEFAULTS, imapSmtpFromSettings } from "./imap-smtp-defaults";

// Nothing stored: IMAP off, SMTP submission on, as the IMAP and SMTP servers treat it
assert.deepEqual(imapSmtpFromSettings(undefined), IMAP_SMTP_DEFAULTS);
assert.deepEqual(imapSmtpFromSettings(null), { imap_enabled: false, smtp_enabled: true, allow_tracking: false, allow_aliases: false });
assert.equal(imapSmtpFromSettings({ smtp_config: {} }).smtp_enabled, true);
assert.equal(imapSmtpFromSettings({ smtp_config: null, imap_config: null }).smtp_enabled, true);
assert.equal(imapSmtpFromSettings({ imap_config: {} }).imap_enabled, false);

// Stored values win
assert.equal(imapSmtpFromSettings({ smtp_config: { enable_smtp: false } }).smtp_enabled, false);
assert.equal(imapSmtpFromSettings({ imap_config: { enable_imap: true } }).imap_enabled, true);
assert.deepEqual(
    imapSmtpFromSettings({
        imap_config: { enable_imap: true },
        smtp_config: { enable_smtp: true, allow_email_tracking: true, enable_smtp_from_alias: true },
    }),
    { imap_enabled: true, smtp_enabled: true, allow_tracking: true, allow_aliases: true },
);

console.log("imap-smtp-defaults tests passed");
