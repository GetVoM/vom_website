import "server-only";
import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createDraftCore, deleteDraftCore, savePostCore } from "@/lib/admin/posts";
import type { PostInput } from "@/lib/admin/schemas";
import { bodyToHtml } from "@/lib/editor/html";
import { mergePost, type PostChanges } from "../merge";
import { fail, fromCore, ok, safe, type ToolContext } from "../result";

const uuid = z.string().uuid();
const maybeText = z.string().nullable().optional();

/** The fields create_post and update_post share. Omitted means unchanged; null clears where it makes sense. */
const editable = {
  title: z.string().max(300).optional(),
  path: z.string().optional().describe("Public path with both slashes, like /accounting/trial-balance/. English posts start with /en/. Fixed once the post has been published."),
  lang: z.enum(["ar", "en"]).optional(),
  seo_title: maybeText,
  seo_description: maybeText,
  excerpt: maybeText,
  cover_image: maybeText.describe("Public image address, e.g. from upload_image"),
  cover_alt: maybeText,
  cover_width: z.number().int().positive().nullable().optional(),
  cover_height: z.number().int().positive().nullable().optional(),
  primary_category_id: uuid.nullable().optional(),
  category_ids: z.array(uuid).max(30).optional(),
  author_id: uuid.nullable().optional(),
  reviewed_by_id: uuid.nullable().optional(),
  alternate_post_id: uuid.nullable().optional().describe("The same post in the other language"),
  published_at: z.string().datetime({ offset: true }).nullable().optional(),
  body_html: z.string().optional().describe("The whole body as HTML (h2, h3, p, ul, ol, table, figure with img and figcaption, details). Replaces the body."),
  body_edits: z
    .array(z.object({ find: z.string(), replace: z.string() }))
    .max(50)
    .optional()
    .describe("Small changes to the current body HTML. Each find must occur exactly once. Use instead of body_html."),
};

/** The post as the shared save rules take it, built from its stored row. */
async function loadInput(context: ToolContext, id: string): Promise<PostInput | null> {
  const { data: row } = await context.supabase.from("posts").select("*, post_categories(category_id)").eq("id", id).maybeSingle();
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    path: row.path,
    lang: row.lang === "en" ? "en" : "ar",
    seoTitle: row.seo_title ?? "",
    seoDescription: row.seo_description ?? "",
    excerpt: row.excerpt ?? "",
    coverImage: row.cover_image ?? "",
    coverAlt: row.cover_alt ?? "",
    coverWidth: row.cover_width,
    coverHeight: row.cover_height,
    primaryCategoryId: row.primary_category_id,
    categoryIds: row.post_categories.map((link) => link.category_id),
    authorId: row.author_id,
    reviewedById: row.reviewed_by_id,
    alternatePostId: row.alternate_post_id,
    publishedAt: row.published_at,
    // A draft made in /admin and never saved has no document yet.
    content: row.content_json,
    intent: "save",
  };
}

async function save(context: ToolContext, id: string, changes: PostChanges, intent: "save" | "publish" | "unpublish") {
  const base = await loadInput(context, id);
  if (!base) return fail("Post not found");
  const next = mergePost(base, changes);
  if (typeof next === "string") return fail(next);
  const result = await savePostCore(context.supabase, { ...next, intent });
  return fromCore(context, result, { id });
}

export function registerPostTools(server: McpServer, context: ToolContext) {
  server.registerTool(
    "list_posts",
    {
      title: "List posts",
      description: "Lists posts, news and templates, newest edit first, with each one's view total. Filter by type, language, status, category or a word in the title.",
      inputSchema: {
        type: z.enum(["post", "news", "template"]).optional(),
        lang: z.enum(["ar", "en"]).optional(),
        status: z.enum(["draft", "published"]).optional(),
        category_id: uuid.optional(),
        q: z.string().max(200).optional().describe("Matches inside titles"),
        limit: z.number().int().min(1).max(100).default(20),
        offset: z.number().int().min(0).default(0),
      },
      annotations: { readOnlyHint: true },
    },
    (args) =>
      safe(async () => {
        const columns = "id, title, path, type, lang, status, published_at, updated_at, post_views(total)";
        let query = context.supabase.from("posts").select(args.category_id ? `${columns}, post_categories!inner(category_id)` : columns, { count: "exact" });
        if (args.type) query = query.eq("type", args.type);
        if (args.lang) query = query.eq("lang", args.lang);
        if (args.status) query = query.eq("status", args.status);
        if (args.category_id) query = query.eq("post_categories.category_id", args.category_id);
        if (args.q) query = query.ilike("title", `%${args.q.replace(/[%_\\]/g, "\\$&")}%`);
        const { data, count, error } = await query
          .order("updated_at", { ascending: false })
          .range(args.offset, args.offset + args.limit - 1)
          .overrideTypes<{ id: string; title: string; path: string; type: string; lang: string; status: string; published_at: string | null; updated_at: string; post_views: { total: number } | null }[], { merge: false }>();
        if (error) return fail(error.message);
        return ok({ total: count ?? 0, offset: args.offset, posts: data.map(({ post_views, ...post }) => ({ ...post, views: post_views?.total ?? 0 })) });
      }),
  );

  server.registerTool(
    "get_post",
    {
      title: "Get a post",
      description: "Reads one post by id or by public path, with its body as HTML.",
      inputSchema: { id: uuid.optional(), path: z.string().optional().describe("Public path, like /accounting/trial-balance/") },
      annotations: { readOnlyHint: true },
    },
    (args) =>
      safe(async () => {
        if (!args.id && !args.path) return fail("Give an id or a path");
        let query = context.supabase.from("posts").select("*, post_categories(category_id), post_views(total)");
        if (args.id) query = query.eq("id", args.id);
        else {
          let path = args.path as string;
          try {
            path = decodeURI(path);
          } catch {}
          query = query.eq("path", path);
        }
        const { data: row, error } = await query.maybeSingle();
        if (error) return fail(error.message);
        if (!row) return fail("Post not found");
        return ok({
          id: row.id,
          type: row.type,
          lang: row.lang,
          status: row.status,
          title: row.title,
          path: row.path,
          seo_title: row.seo_title,
          seo_description: row.seo_description,
          excerpt: row.excerpt,
          cover_image: row.cover_image,
          cover_alt: row.cover_alt,
          cover_width: row.cover_width,
          cover_height: row.cover_height,
          primary_category_id: row.primary_category_id,
          category_ids: row.post_categories.map((link) => link.category_id),
          author_id: row.author_id,
          reviewed_by_id: row.reviewed_by_id,
          alternate_post_id: row.alternate_post_id,
          published_at: row.published_at,
          modified_at: row.modified_at,
          updated_at: row.updated_at,
          views: Array.isArray(row.post_views) ? (row.post_views[0]?.total ?? 0) : ((row.post_views as { total: number } | null)?.total ?? 0),
          body_html: bodyToHtml(row.content_json),
        });
      }),
  );

  server.registerTool(
    "create_post",
    {
      title: "Create a draft",
      description: "Creates a draft post, news item or template, optionally filling its fields. It stays a draft until publish_post.",
      inputSchema: { type: z.enum(["post", "news", "template"]).default("post"), ...editable, lang: z.enum(["ar", "en"]).default("ar") },
      annotations: { destructiveHint: false },
    },
    (args) =>
      safe(async () => {
        const { type, lang, ...rest } = args;
        const draft = await createDraftCore(context.supabase, { type, lang });
        if (!draft.ok) return fail(draft.message);
        if (!Object.values(rest).some((value) => value !== undefined)) return ok({ id: draft.id, message: "Draft created" });
        // A draft that could not take its fields stays empty rather than half filled; say so, with its id.
        const orphan = (reason: string) => fail(`The draft ${draft.id} was created but its fields were not saved: ${reason}`);
        try {
          const saved = await save(context, draft.id, { ...rest, lang }, "save");
          return saved.isError ? orphan((saved.content[0] as { text: string }).text) : saved;
        } catch (error) {
          return orphan(error instanceof Error ? error.message : "unexpected error");
        }
      }),
  );

  server.registerTool(
    "update_post",
    {
      title: "Update a post",
      description: "Changes the given fields of a post and leaves the rest. The status does not change. A published post's path cannot change.",
      inputSchema: { id: uuid, ...editable },
    },
    ({ id, ...changes }) => safe(() => save(context, id, changes, "save")),
  );

  server.registerTool(
    "publish_post",
    {
      title: "Publish a post",
      description: "Publishes a draft (it needs a title and a real path), or re-saves a published post as reviewed today. Public pages update within moments, and a published address can never be changed or deleted afterwards, so only publish when asked.",
      inputSchema: { id: uuid },
      annotations: { destructiveHint: true, idempotentHint: true },
    },
    ({ id }) => safe(() => save(context, id, {}, "publish")),
  );

  server.registerTool(
    "unpublish_post",
    {
      title: "Unpublish a post",
      description: "Returns a published post to draft. Its address stops answering until it is published again, so only use this when asked.",
      inputSchema: { id: uuid },
      annotations: { destructiveHint: true, idempotentHint: true },
    },
    ({ id }) => safe(() => save(context, id, {}, "unpublish")),
  );

  server.registerTool(
    "delete_draft",
    {
      title: "Delete a draft",
      description: "Deletes a post that has never been published. A post that was ever published cannot be deleted.",
      inputSchema: { id: uuid },
      annotations: { destructiveHint: true },
    },
    ({ id }) => safe(async () => fromCore(context, await deleteDraftCore(context.supabase, id), { id })),
  );
}
