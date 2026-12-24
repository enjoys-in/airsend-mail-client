import assert from "node:assert/strict";
import { adminProxyTarget as t } from "./admin-proxy-path";
const API = "https://api.airsend.in";

assert.equal(t(API, ["users"], ""), "https://api.airsend.in/api/v1/admin/users");
assert.equal(t(API + "/", ["domain", "logs", "a.com"], "?page=2"), "https://api.airsend.in/api/v1/admin/domain/logs/a.com?page=2");
assert.equal(t(API, ["user", "a b@x.com"], ""), "https://api.airsend.in/api/v1/admin/user/a%20b%40x.com");

const no = (segments: string[], search = "") => assert.equal(t(API, segments, search), null, `should refuse ${JSON.stringify(segments)}`);
no([]); no([""]); no(["."]); no([".."]); no(["..", "webhooks", "internal"]); no(["users", ".."]);
no(["%2e%2e", "webhooks"]); no(["%2E%2e"]); no(["%2e"]); no(["a/b"]); no(["a%2Fb"]); no(["a\\b"]); no(["a%5Cb"]);
no(["%E0%A4%A"]); // malformed escape
console.log("admin-proxy-path: all cases passed");
