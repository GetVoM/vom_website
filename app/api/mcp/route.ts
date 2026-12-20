import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { revalidateTag } from "next/cache";
import { verifyAdminToken } from "@/lib/mcp/auth";
import { createServer } from "@/lib/mcp/server";
import { site } from "@/lib/seo/site";

/**
 * The connector for claude.ai: https://getvom.com/api/mcp/ (with the trailing slash: the site redirects the
 * slashless address, and an MCP client should not have to follow a redirect). Stateless
 * streamable HTTP; each request is checked against Supabase Auth's OAuth server
 * (lib/mcp/auth.ts) and then served by a fresh MCP server whose tools act as
 * the signed-in admin. docs/architecture.md describes the flow and the one-time
 * dashboard settings.
 */
export const maxDuration = 60;

const RESOURCE_METADATA = `${site.url}/.well-known/oauth-protected-resource/api/mcp/`;

function unauthorised(status: 401 | 403, description: string) {
  const headers = new Headers({ "content-type": "application/json" });
  if (status === 401) headers.set("www-authenticate", `Bearer resource_metadata="${RESOURCE_METADATA}", error="invalid_token", error_description="${description}"`);
  return new Response(JSON.stringify({ error: status === 401 ? "invalid_token" : "forbidden", error_description: description }), { status, headers });
}

async function handle(request: Request): Promise<Response> {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) {
    const headers = new Headers({ "content-type": "application/json", "www-authenticate": `Bearer resource_metadata="${RESOURCE_METADATA}"` });
    return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers });
  }
  const verified = await verifyAdminToken(token);
  if ("error" in verified) return verified.error === "forbidden" ? unauthorised(403, "This account is not an admin of the site") : unauthorised(401, "The access token is invalid or has expired");

  const server = createServer({
    supabase: verified.supabase,
    userId: verified.userId,
    revalidate: (tags) => {
      for (const tag of new Set(tags)) revalidateTag(tag, "max");
    },
  });
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  return transport.handleRequest(request, { authInfo: { token, clientId: verified.clientId, scopes: [] } });
}

/** Stateless: there is no stream to open and no session to end, so a GET or DELETE must not hold a function open until it times out. */
const notAllowed = () => new Response(JSON.stringify({ error: "Use POST" }), { status: 405, headers: { allow: "POST", "content-type": "application/json" } });

export { handle as POST, notAllowed as GET, notAllowed as DELETE };
