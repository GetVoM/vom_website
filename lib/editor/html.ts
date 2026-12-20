import "server-only";
import { generateJSON } from "@tiptap/html/server";
import type { JSONContent } from "@tiptap/core";
import { postExtensions } from "./extensions.ts";
import { renderPostBody } from "./render.ts";

/**
 * Converting between the HTML the connector reads and writes and the stored
 * editor document. HTML goes in through the editor's own schema and then
 * through `renderPostBody`, so what is stored is what an editor save stores:
 * anything outside the schema (scripts, handlers, odd links) is gone.
 */
export function htmlToBody(html: string): { json: JSONContent; html: string } {
  return renderPostBody(generateJSON(html, postExtensions));
}

/** An editor document with nothing in it: what a draft that was never saved holds. */
export const EMPTY_DOC: JSONContent = { type: "doc", content: [] };

/** The stored HTML of an editor document, as the editor would render it. A draft never saved has no document: empty. */
export function bodyToHtml(json: unknown): string {
  if (json === null || json === undefined) return "";
  return renderPostBody(json).html;
}

/**
 * Find-and-replace edits for a small change to a long body. Each `find` must
 * occur exactly once in the text as it stands when that edit is applied; if any
 * edit cannot be applied nothing changes.
 */
export function applyBodyEdits(html: string, edits: { find: string; replace: string }[]): { ok: true; html: string } | { ok: false; message: string } {
  let result = html;
  for (const [index, { find, replace }] of edits.entries()) {
    if (!find) return { ok: false, message: `Edit ${index + 1}: "find" is empty` };
    const first = result.indexOf(find);
    if (first === -1) return { ok: false, message: `Edit ${index + 1}: the text was not found in the body` };
    const count = result.split(find).length - 1;
    if (count > 1) return { ok: false, message: `Edit ${index + 1}: the text occurs ${count} times; add surrounding words so it matches once` };
    result = result.slice(0, first) + replace + result.slice(first + find.length);
  }
  return { ok: true, html: result };
}
