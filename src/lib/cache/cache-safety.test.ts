import assert from "node:assert/strict";
import { assertCacheSafe, CacheSafetyError, findUnsafeField, isNeverCacheUrl, isPresignedUrl } from "./cache-safety";

// secrets by field name
assert.equal(findUnsafeField({ token: "abc" }), "token");
assert.equal(findUnsafeField({ result: { items: [{ id: 1 }, { accessToken: "x" }] } }), "result.items[1].accessToken");
assert.equal(findUnsafeField({ user: { password: "hunter2" } }), "user.password");
assert.equal(findUnsafeField({ privateKey: "-----BEGIN PGP" }), "privateKey");
assert.equal(findUnsafeField({ armored_private_key_v2: "x" }), "armored_private_key_v2");
assert.equal(findUnsafeField({ totp_uri: "otpauth://totp/x" }), "totp_uri");
assert.equal(findUnsafeField({ client_secret: "s" }), "client_secret");
assert.equal(findUnsafeField({ webhookSecret: "s" }), "webhookSecret");
assert.equal(findUnsafeField({ api_key: "k" }), "api_key");
assert.equal(findUnsafeField({ recoveryCodes: ["a", "b"] }), "recoveryCodes");
assert.equal(findUnsafeField({ join_token: "jwt" }), "join_token");

// metadata is fine: flags, dates, pagination cursors, empty values
assert.equal(findUnsafeField({ hasPassword: true, mfaEnabled: true, passwordUpdatedAt: "2026-01-01", totpEnabled: false }), null);
assert.equal(findUnsafeField({ nextPageToken: "p2", syncToken: "s", tokenType: "Bearer", maxTokens: 10 }), null);
assert.equal(findUnsafeField({ token: "", secret: null, password: undefined }), null);
assert.equal(findUnsafeField({ publicKey: "-----BEGIN PGP PUBLIC", keyId: "abc", fingerprint: "ff" }), null);
assert.equal(findUnsafeField([{ subject: "my password is x", body: "token: 123" }]), null);

// presigned URLs anywhere in the value
const s3 = "https://b.s3.amazonaws.com/f.pdf?X-Amz-Algorithm=AWS4&X-Amz-Credential=a&X-Amz-Signature=abc";
assert.ok(isPresignedUrl(s3));
assert.ok(isPresignedUrl("https://x.blob.core.windows.net/c/f?sv=1&se=2026-01-01&sig=abc"));
assert.ok(isPresignedUrl("https://d.cloudfront.net/f?Expires=1&Signature=a&Key-Pair-Id=k"));
assert.ok(!isPresignedUrl("https://airsend.in/v2/u/mail/inbox?page=2"));
assert.equal(findUnsafeField({ files: [{ name: "a", url: s3 }] }), "files[0].url (presigned URL)");

// development: throws; production: refuses quietly
assert.throws(() => assertCacheSafe({ token: "x" }, "test"), CacheSafetyError);
assert.equal(assertCacheSafe({ name: "x" }, "test"), true);
const env = process.env as Record<string, string | undefined>;
const before = env.NODE_ENV;
env.NODE_ENV = "production";
const warn = console.warn;
console.warn = () => undefined;
assert.equal(assertCacheSafe({ secret: "x" }, "test"), false);
console.warn = warn;
env.NODE_ENV = before;

// endpoints never cached
for (const url of ["/api/v1/auth/login", "/api/v1/mail-keys", "/api/v1/mail-keys?mailbox=a", "/api/v1/mcp/keys", "/api/v1/admin/api-keys", "/api/v1/security/totp/setup", "/api/v1/invite/verify/abc", "/api/files/download?id=1", "/api/auth/get-session", "/intercom/v1/guest-links"]) {
  assert.ok(isNeverCacheUrl(url), url);
}
for (const url of ["/api/v1/shared-mailboxes", "/api/v1/get-user-settings", "/api/v1/security/mfa", "/api/v1/mcp/connections", "/intercom/v1/colleagues", "/api/v1/get-folder-labels?type=ALL"]) {
  assert.ok(!isNeverCacheUrl(url), url);
}
console.log("cache-safety: all cases passed");
