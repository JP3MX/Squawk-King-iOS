const { test } = require("node:test");
const assert = require("node:assert/strict");
const { validateBackendUrl } = require("./validate-backend.cjs");

test("accepts the verified People's Choice backend and a public override", () => {
  assert.equal(validateBackendUrl("https://backend-production-81bd5.up.railway.app/"),
    "https://backend-production-81bd5.up.railway.app");
  assert.equal(validateBackendUrl("https://api.jp3aviation.com"), "https://api.jp3aviation.com");
});

for (const value of [undefined, "", " https://api.jp3aviation.com", "https://", "http://api.jp3aviation.com",
  "https://release-verification.invalid", "https://backend.railway.internal", "https://localhost",
  "https://127.0.0.1", "https://[::1]", "https://192.168.1.1", "https://example.com",
  "https://api.jp3aviation.com/api", "https://api.jp3aviation.com?token=secret",
  "https://api.jp3aviation.com/#fragment", "https://user:password@api.jp3aviation.com"]) {
  test(`rejects invalid release configuration: ${String(value)}`, () => {
    assert.throws(() => validateBackendUrl(value), /public HTTPS backend origin/);
  });
}
