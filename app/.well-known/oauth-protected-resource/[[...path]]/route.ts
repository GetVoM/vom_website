import { site } from "@/lib/seo/site";

/**
 * Tells an MCP client (claude.ai) where to sign in for the connector at
 * /api/mcp: Supabase Auth's OAuth server. RFC 9728 puts the resource's path
 * after /.well-known/oauth-protected-resource, hence this catch-all; only the
 * connector's own path answers.
 */
export async function GET(_: Request, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await params;
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL;
  // The root address answers too: some clients ask there first.
  if ((path.length > 0 && path.join("/") !== "api/mcp") || !supabase) return new Response("Not found", { status: 404 });
  return Response.json(
    { resource: `${site.url}/api/mcp/`, authorization_servers: [`${supabase}/auth/v1`], bearer_methods_supported: ["header"], resource_name: "VoM website content" },
    { headers: { "cache-control": "public, max-age=300" } },
  );
}
