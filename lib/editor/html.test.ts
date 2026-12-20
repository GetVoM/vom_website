/**
 * Converting between the HTML Claude writes and the stored editor document.
 * Run with `pnpm test`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyBodyEdits, bodyToHtml, htmlToBody } from "./html.ts";

test("a heading, paragraph and list survive a round trip unchanged", () => {
  const { json, html } = htmlToBody("<h2>عنوان</h2><p>نص</p><ul><li>بند</li></ul>");
  assert.equal(bodyToHtml(json), html);
  assert.match(html, /<h2[^>]*>عنوان<\/h2>/);
  assert.match(html, /<li>/);
});

test("scripts and event handlers never reach the stored body", () => {
  const { html } = htmlToBody('<p onclick="x()">a</p><script>alert(1)</script><img src="https://media.getvom.com/a.webp" onerror="x()">');
  assert.doesNotMatch(html, /onclick|onerror|<script|alert\(1\)/);
});

test("a javascript: link is dropped but its text stays", () => {
  const { html } = htmlToBody('<p><a href="javascript:alert(1)">اضغط</a></p>');
  assert.doesNotMatch(html, /javascript:/);
  assert.match(html, /اضغط/);
});

test("a figure keeps its image, alt text and caption", () => {
  const { html } = htmlToBody('<figure><img src="https://media.getvom.com/a.webp" alt="وصف"><figcaption>تعليق</figcaption></figure>');
  assert.match(html, /src="https:\/\/media\.getvom\.com\/a\.webp"/);
  assert.match(html, /alt="وصف"/);
  assert.match(html, /تعليق/);
});

test("body edits apply in order when each find matches once", () => {
  const result = applyBodyEdits("<p>one two</p>", [
    { find: "one", replace: "1" },
    { find: "two", replace: "2" },
  ]);
  assert.deepEqual(result, { ok: true, html: "<p>1 2</p>" });
});

test("a find that matches nothing fails and changes nothing", () => {
  const result = applyBodyEdits("<p>one</p>", [{ find: "one", replace: "1" }, { find: "zzz", replace: "x" }]);
  assert.equal(result.ok, false);
});

test("a find that matches twice fails", () => {
  const result = applyBodyEdits("<p>a a</p>", [{ find: "a", replace: "b" }]);
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.message, /2/);
});

test("a missing body reads as empty", () => {
  assert.equal(bodyToHtml(null), "");
});
