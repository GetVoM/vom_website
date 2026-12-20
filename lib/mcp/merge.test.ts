/**
 * How the connector's partial updates combine with what is stored. Run with `pnpm test`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeAuthor, mergeCategory, mergePost } from "./merge.ts";

const base = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "عنوان",
  path: "/accounting/x/",
  lang: "ar" as const,
  seoTitle: "seo",
  seoDescription: "desc",
  excerpt: "ex",
  coverImage: "https://media.getvom.com/a.webp",
  coverAlt: "alt",
  coverWidth: 1200,
  coverHeight: 630,
  primaryCategoryId: null,
  categoryIds: [],
  authorId: null,
  reviewedById: null,
  alternatePostId: null,
  publishedAt: null,
  content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "one two" }] }] },
  intent: "save" as const,
};

test("fields left out keep their stored value", () => {
  const next = mergePost(base, { title: "جديد" });
  assert.ok(typeof next !== "string");
  assert.equal(next.title, "جديد");
  assert.equal(next.seoTitle, "seo");
  assert.equal(next.coverWidth, 1200);
});

test("null clears a text field", () => {
  const next = mergePost(base, { seo_title: null });
  assert.ok(typeof next !== "string");
  assert.equal(next.seoTitle, "");
});

test("a new cover without sizes drops the old cover's sizes", () => {
  const next = mergePost(base, { cover_image: "https://media.getvom.com/b.webp" });
  assert.ok(typeof next !== "string");
  assert.equal(next.coverWidth, null);
  assert.equal(next.coverHeight, null);
});

test("a new cover with sizes keeps the given sizes", () => {
  const next = mergePost(base, { cover_image: "https://media.getvom.com/b.webp", cover_width: 800, cover_height: 400 });
  assert.ok(typeof next !== "string");
  assert.equal(next.coverWidth, 800);
});

test("body_html and body_edits together are refused", () => {
  assert.equal(typeof mergePost(base, { body_html: "<p>x</p>", body_edits: [{ find: "a", replace: "b" }] }), "string");
});

test("body_edits change one place in the stored body", () => {
  const next = mergePost(base, { body_edits: [{ find: "two", replace: "2" }] });
  assert.ok(typeof next !== "string");
  assert.match(JSON.stringify(next.content), /one 2/);
});

test("a body_edits that matches nothing is refused", () => {
  assert.equal(typeof mergePost(base, { body_edits: [{ find: "zzz", replace: "b" }] }), "string");
});

test("a draft with no stored body can be given one", () => {
  const next = mergePost({ ...base, content: null }, { body_html: "<p>جديد</p>" });
  assert.ok(typeof next !== "string");
  assert.match(JSON.stringify(next.content), /جديد/);
});

test("a draft with no stored body can take other fields", () => {
  const next = mergePost({ ...base, content: null }, { title: "x" });
  assert.ok(typeof next !== "string");
  assert.equal(next.title, "x");
});

test("a publish date is refused while the path is still the draft's placeholder", () => {
  assert.equal(typeof mergePost({ ...base, path: "/draft-ab12cd34/" }, { published_at: "2026-12-25T00:00:00+03:00" }), "string");
  assert.ok(typeof mergePost({ ...base, path: "/draft-ab12cd34/" }, { path: "/real/", published_at: "2026-12-25T00:00:00+03:00" }) !== "string");
});

const category = { id: "c", name: "اسم", path: "/accounting/", lang: "ar", seo_title: "t", seo_description: "d", intro: "i" };

test("renaming a category keeps its SEO text and intro", () => {
  const next = mergeCategory(category, { id: "c", name: "اسم جديد" });
  assert.equal(next.name, "اسم جديد");
  assert.equal(next.seoTitle, "t");
  assert.equal(next.seoDescription, "d");
  assert.equal(next.intro, "i");
  assert.equal(next.path, "/accounting/");
});

test("null clears a category field", () => {
  assert.equal(mergeCategory(category, { id: "c", intro: null }).intro, "");
});

const author = { id: "a", slug: "abass", name: "عباس", job_title: "محاسب", credentials: "CPA", bio: "نبذة", same_as: ["https://a.example/x", "https://b.example/y"] };

test("updating an author's bio keeps everything else", () => {
  const next = mergeAuthor(author, { id: "a", bio: "جديدة" });
  assert.equal(next.bio, "جديدة");
  assert.equal(next.jobTitle, "محاسب");
  assert.equal(next.credentials, "CPA");
  assert.equal(next.sameAs, "https://a.example/x https://b.example/y");
  assert.equal(next.slug, "abass");
});

test("an empty same_as list clears the links", () => {
  assert.equal(mergeAuthor(author, { id: "a", same_as: [] }).sameAs, "");
});
