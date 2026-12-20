import "server-only";
import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { fail, ok, safe, type ToolContext } from "../result";

export function registerViewTools(server: McpServer, context: ToolContext) {
  server.registerTool(
    "top_posts_by_views",
    {
      title: "Most viewed posts",
      description: "The published posts with the most views, highest first. Views count each visitor once for the life of the post; it is approximate, and very popular posts count slightly low.",
      inputSchema: { limit: z.number().int().min(1).max(50).default(10), type: z.enum(["post", "news", "template"]).optional(), lang: z.enum(["ar", "en"]).optional() },
      annotations: { readOnlyHint: true },
    },
    (args) =>
      safe(async () => {
        let query = context.supabase.from("post_views").select("total, posts!inner(id, title, path, type, lang, status)").eq("posts.status", "published");
        if (args.type) query = query.eq("posts.type", args.type);
        if (args.lang) query = query.eq("posts.lang", args.lang);
        const { data, error } = await query.order("total", { ascending: false }).limit(args.limit);
        if (error) return fail(error.message);
        return ok(data.map(({ total, posts }) => ({ views: total, ...(posts as unknown as Record<string, unknown>) })));
      }),
  );
}
