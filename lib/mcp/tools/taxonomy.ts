import "server-only";
import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { deleteAuthorCore, deleteCategoryCore, saveAuthorCore, saveCategoryCore } from "@/lib/admin/taxonomy";
import { mergeAuthor, mergeCategory } from "../merge";
import { fail, fromCore, ok, safe, type ToolContext } from "../result";

const uuid = z.string().uuid();

export function registerTaxonomyTools(server: McpServer, context: ToolContext) {
  server.registerTool(
    "list_categories",
    { title: "List categories", description: "Lists every category with its path, language and SEO text.", inputSchema: {}, annotations: { readOnlyHint: true } },
    () =>
      safe(async () => {
        const { data, error } = await context.supabase.from("categories").select("id, name, path, lang, seo_title, seo_description, intro").order("path");
        return error ? fail(error.message) : ok(data);
      }),
  );

  server.registerTool(
    "save_category",
    {
      title: "Create or update a category",
      description: "Without an id, creates a category (name, path and lang are required). With an id, changes only the fields you send and keeps the rest; an existing category keeps its path.",
      inputSchema: {
        id: uuid.optional(),
        name: z.string().max(120).optional(),
        path: z.string().optional().describe("Public path with both slashes, like /accounting/. Only for a new category."),
        lang: z.enum(["ar", "en"]).optional(),
        seo_title: z.string().nullable().optional(),
        seo_description: z.string().nullable().optional(),
        intro: z.string().nullable().optional(),
      },
    },
    (args) =>
      safe(async () => {
        if (!args.id) {
          if (!args.name || !args.path || !args.lang) return fail("A new category needs name, path and lang");
          return fromCore(context, await saveCategoryCore(context.supabase, { name: args.name, path: args.path, lang: args.lang, seoTitle: args.seo_title ?? "", seoDescription: args.seo_description ?? "", intro: args.intro ?? "" }));
        }
        const { data: row, error } = await context.supabase.from("categories").select("id, name, path, lang, seo_title, seo_description, intro").eq("id", args.id).maybeSingle();
        if (error) return fail(error.message);
        if (!row) return fail("Category not found");
        return fromCore(context, await saveCategoryCore(context.supabase, mergeCategory(row, { ...args, id: args.id })));
      }),
  );

  server.registerTool(
    "delete_category",
    { title: "Delete a category", description: "Deletes a category that no post uses. Refused while any post is in it.", inputSchema: { id: uuid }, annotations: { destructiveHint: true } },
    ({ id }) => safe(async () => fromCore(context, await deleteCategoryCore(context.supabase, id), { id })),
  );

  server.registerTool(
    "list_authors",
    { title: "List authors", description: "Lists every author and reviewer.", inputSchema: {}, annotations: { readOnlyHint: true } },
    () =>
      safe(async () => {
        const { data, error } = await context.supabase.from("authors").select("id, slug, name, job_title, credentials, bio, same_as").order("name");
        return error ? fail(error.message) : ok(data);
      }),
  );

  server.registerTool(
    "save_author",
    {
      title: "Create or update an author",
      description: "Without an id, creates an author (name and slug are required; their page is /author/<slug>/). With an id, changes only the fields you send and keeps the rest; the slug stays.",
      inputSchema: {
        id: uuid.optional(),
        name: z.string().max(120).optional(),
        slug: z.string().optional().describe("Letters, numbers and hyphens. Only for a new author."),
        job_title: z.string().nullable().optional(),
        credentials: z.string().nullable().optional(),
        bio: z.string().nullable().optional(),
        same_as: z.array(z.string().url()).max(10).optional().describe("Profile links, https only"),
      },
    },
    (args) =>
      safe(async () => {
        if (!args.id) {
          if (!args.name || !args.slug) return fail("A new author needs name and slug");
          return fromCore(context, await saveAuthorCore(context.supabase, { name: args.name, slug: args.slug, jobTitle: args.job_title ?? "", credentials: args.credentials ?? "", bio: args.bio ?? "", sameAs: (args.same_as ?? []).join(" ") }));
        }
        const { data: row, error } = await context.supabase.from("authors").select("id, slug, name, job_title, credentials, bio, same_as").eq("id", args.id).maybeSingle();
        if (error) return fail(error.message);
        if (!row) return fail("Author not found");
        return fromCore(context, await saveAuthorCore(context.supabase, mergeAuthor(row, { ...args, id: args.id })));
      }),
  );

  server.registerTool(
    "delete_author",
    { title: "Delete an author", description: "Deletes an author who has no posts, as author or reviewer. Refused otherwise.", inputSchema: { id: uuid }, annotations: { destructiveHint: true } },
    ({ id }) => safe(async () => fromCore(context, await deleteAuthorCore(context.supabase, id), { id })),
  );
}
