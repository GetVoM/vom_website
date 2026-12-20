import { createClient } from "@supabase/supabase-js";
import { createHmac } from "node:crypto";
import type { Database } from "@/lib/supabase/types";
import { clientIp, isBot, visitorHash } from "@/lib/views/visitor";

/**
 * Counts one view of a published article: POST {"id": "<post uuid>"}. The
 * visitor is a keyed hash of their address and browser, checked against the
 * post's fixed-size filter in the database (record_view), so a visitor counts
 * once and nothing about them is stored. Crawlers are not counted. Answers
 * 204 when counted, already counted, or a bot; 400 for a bad body; 404 for a
 * post that is unknown or not published.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let admin: ReturnType<typeof createClient<Database>> | undefined;
function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  admin ??= createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return admin;
}

/** VIEWS_SECRET if set; otherwise a key derived from the service role key, so nothing blocks on a new variable. */
const secret = () => process.env.VIEWS_SECRET || createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").update("views").digest("hex");

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const id = body && typeof body === "object" && "id" in body && typeof body.id === "string" ? body.id : "";
  if (!UUID.test(id)) return new Response(null, { status: 400 });

  const userAgent = request.headers.get("user-agent") ?? "";
  const ip = clientIp(request.headers);
  if (isBot(userAgent) || !ip) return new Response(null, { status: 204 });

  const supabase = serviceClient();
  if (!supabase) return new Response(null, { status: 503 });
  const { data, error } = await supabase.rpc("record_view", { p_post: id, p_visitor: `\\x${visitorHash(ip, userAgent, secret()).toString("hex")}` });
  if (error) return new Response(null, { status: 503 });
  return new Response(null, { status: data === 0 ? 404 : 204 });
}
