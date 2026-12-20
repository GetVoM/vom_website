/**
 * Which return addresses the connector's consent page will send an approval to. Run with `pnpm test`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { isTrustedRedirect } from "./redirects.ts";

test("claude.ai and claude.com callbacks are trusted", () => {
  assert.equal(isTrustedRedirect("https://claude.ai/api/mcp/auth_callback"), true);
  assert.equal(isTrustedRedirect("https://claude.com/api/mcp/auth_callback"), true);
});

test("look-alikes, other hosts and insecure schemes are not", () => {
  for (const uri of ["https://claude.ai.evil.com/cb", "https://evilclaude.ai/cb", "https://claude.ai@evil.com/cb", "http://claude.ai/cb", "https://evil.com/claude.ai", "javascript:alert(1)", "not a url", "", "https://claude.ai:8443/cb"]) {
    assert.equal(isTrustedRedirect(uri), false, uri);
  }
});

test("extra hosts from the setting are trusted too", () => {
  assert.equal(isTrustedRedirect("https://app.example.com/cb", "app.example.com, other.example.com"), true);
  assert.equal(isTrustedRedirect("https://third.example.com/cb", "app.example.com"), false);
});
