import "server-only";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ToolContext } from "./result";
import { registerImageTools } from "./tools/images";
import { registerLeadTools } from "./tools/leads";
import { registerPostTools } from "./tools/posts";
import { registerTaxonomyTools } from "./tools/taxonomy";
import { registerViewTools } from "./tools/views";

const INSTRUCTIONS = `This connector manages the content of getvom.com (VoM, a Saudi cloud accounting product): posts, news and templates; their categories and authors; images; and form leads (read-only).
Arabic is the main language and English mirrors it at /en. Post bodies are HTML. Public pages update within moments of a change.
Rules the site enforces: a published post's path never changes and a post that was ever published cannot be deleted. Publish only when the owner asks. Write Arabic copy natively, direct, in the second person singular, and never translate it from English or the other way round.
To add an image: upload_image first, then use its public_url as cover_image (with cover_width and cover_height) or in an img inside body_html.`;

/** One MCP server per request (the transport is stateless), with every tool bound to the signed-in admin's context. */
export function createServer(context: ToolContext): McpServer {
  const server = new McpServer({ name: "vom-website", version: "1.0.0" }, { instructions: INSTRUCTIONS });
  registerPostTools(server, context);
  registerTaxonomyTools(server, context);
  registerLeadTools(server, context);
  registerImageTools(server);
  registerViewTools(server, context);
  return server;
}
