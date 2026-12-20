/**
 * The connector's token check, for tokens that cannot be real. Run with `pnpm test`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
const { verifyAdminToken } = await import("./auth.ts");

test("a malformed token is invalid, not a crash", async () => {
  for (const token of ["abc.def.ghi", "not-a-jwt", "a.b", "....", "\u0000\u0001.x.y"]) {
    assert.deepEqual(await verifyAdminToken(token), { error: "invalid" }, token);
  }
});
