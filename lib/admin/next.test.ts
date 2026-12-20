/**
 * Where the admin sign-in may send someone afterwards. Run with `pnpm test`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { safeNext } from "./next.ts";

test("an address inside the admin is kept, query and all", () => {
  assert.equal(safeNext("/admin/oauth/consent?authorization_id=abc"), "/admin/oauth/consent?authorization_id=abc");
  assert.equal(safeNext("/admin/posts/"), "/admin/posts/");
});

test("anything that leaves the admin is refused", () => {
  for (const value of ["https://evil.com", "//evil.com", "/other/", "/administrator/", "/admin//evil.com", "/admin/\\evil.com", "", "admin/posts/", "/admin/%0d%0aSet-Cookie:x", null, undefined]) {
    assert.equal(safeNext(value), null, String(value));
  }
});
