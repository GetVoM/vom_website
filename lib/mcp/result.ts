import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { Database } from "@/lib/supabase/types";

/** What every tool gets: the signed-in admin's client (row level security applies) and a way to expire cache tags. */
export type ToolContext = {
  supabase: SupabaseClient<Database>;
  userId: string;
  revalidate(tags: string[]): void;
};

export const ok = (data: unknown): CallToolResult => ({ content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data, null, 2) }] });

export const fail = (message: string): CallToolResult => ({ isError: true, content: [{ type: "text", text: message }] });

/** Runs a tool body; anything it throws becomes a tool error the model can read, not a broken request. */
export async function safe(run: () => Promise<CallToolResult>): Promise<CallToolResult> {
  try {
    return await run();
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unexpected error");
  }
}

/** Turns a shared-rules result into a tool result, expiring the cache tags a successful change touched. */
export function fromCore(context: ToolContext, result: { ok: true; message: string; tags: string[] } | { ok: false; message: string }, extra: Record<string, unknown> = {}): CallToolResult {
  if (!result.ok) return fail(result.message);
  context.revalidate(result.tags);
  return ok({ ...extra, message: result.message });
}
