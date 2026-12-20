import "server-only";
import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { leadsQuery } from "@/lib/admin/leads";
import { fail, ok, safe, type ToolContext } from "../result";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

export function registerLeadTools(server: McpServer, context: ToolContext) {
  server.registerTool(
    "list_leads",
    {
      title: "List leads",
      description: "Reads form submissions (read-only), newest first. These are people's contact details: use them only for what the owner asked. Days are Riyadh time.",
      inputSchema: {
        form: z.string().max(64).optional().describe("The form's name, as in the admin's Leads filter"),
        from: day.optional(),
        to: day.optional(),
        limit: z.number().int().min(1).max(100).default(20),
        offset: z.number().int().min(0).default(0),
      },
      annotations: { readOnlyHint: true },
    },
    (args) =>
      safe(async () => {
        const { data, count, error } = await leadsQuery(context.supabase, { form: args.form, from: args.from, to: args.to }).range(args.offset, args.offset + args.limit - 1);
        if (error) return fail(error.message);
        return ok({ total: count ?? 0, offset: args.offset, leads: data });
      }),
  );
}
