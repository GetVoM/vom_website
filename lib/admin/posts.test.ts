/**
 * The post input rules shared by the editor and the connector. Run with `pnpm test`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { postInput } from "./schemas.ts";

const base = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "عنوان",
  path: "/accounting/ميزان-المراجعة/",
  lang: "ar",
  seoTitle: "",
  seoDescription: "",
  excerpt: "",
  coverImage: "",
  coverAlt: "",
  coverWidth: null,
  coverHeight: null,
  primaryCategoryId: null,
  categoryIds: [],
  authorId: null,
  reviewedById: null,
  alternatePostId: null,
  publishedAt: null,
  content: { type: "doc", content: [] },
  intent: "save",
};

const parse = (patch: Record<string, unknown>) => postInput.safeParse({ ...base, ...patch });

test("accepts an Arabic path with both slashes", () => {
  assert.equal(parse({}).success, true);
});

test("rejects a path without a trailing slash", () => {
  assert.equal(parse({ path: "/accounting/x" }).success, false);
});

test("rejects a dot, percent-encoding and doubled slashes in the path", () => {
  for (const path of ["/a.b/", "/a%20b/", "/a//b/"]) assert.equal(parse({ path }).success, false, path);
});

test("rejects paths other routes own", () => {
  for (const path of ["/api/x/", "/admin/x/", "/author/x/", "/tools/x/", "/blog/x/", "/ar/x/", "/x/page/2/"]) assert.equal(parse({ path }).success, false, path);
});

test("rejects an intent other than save, publish or unpublish", () => {
  assert.equal(parse({ intent: "delete" }).success, false);
  for (const intent of ["save", "publish", "unpublish"]) assert.equal(parse({ intent }).success, true, intent);
});

test("turns blank optional text into null", () => {
  const result = parse({ seoTitle: "  " });
  assert.ok(result.success);
  assert.equal(result.data.seoTitle, null);
});
