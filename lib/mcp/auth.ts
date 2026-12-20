import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

/**
 * Checks the bearer token claude.ai sends. Supabase Auth's OAuth server issued
 * it to the admin who approved the connector, so it is a normal signed access
 * token for that user: `getClaims` verifies its signature and expiry, and the
 * `admins` read (which row level security lets only an admin make) proves the
 * user is an admin. The returned client carries the token, so every query the
 * tools make runs as that admin and the database enforces the same rules as in
 * /admin.
 */
export async function verifyAdminToken(token: string): Promise<{ supabase: SupabaseClient<Database>; userId: string; clientId: string } | { error: "invalid" | "forbidden" }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return { error: "invalid" };
  // Three base64url parts: anything else cannot be a token Supabase issued (and could not be put in a header).
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return { error: "invalid" };
  const supabase = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  // getClaims throws on a token that is not even a well-formed JWT; that is just an invalid token.
  let claims: Record<string, unknown> | undefined;
  try {
    const { data, error } = await supabase.auth.getClaims(token);
    if (!error) claims = data?.claims;
  } catch {
    return { error: "invalid" };
  }
  const userId = typeof claims?.sub === "string" ? claims.sub : null;
  if (!claims || !userId) return { error: "invalid" };
  const { data: admin } = await supabase.from("admins").select("user_id").eq("user_id", userId).maybeSingle();
  if (!admin) return { error: "forbidden" };
  return { supabase, userId, clientId: typeof claims.client_id === "string" ? claims.client_id : "" };
}
