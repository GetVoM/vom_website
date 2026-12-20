/**
 * Where the connector's consent page may send an approval. Supabase's OAuth
 * server lets any client register itself (dynamic registration), and the
 * client chooses its own name and return address; a client calling itself
 * "Claude" with another return address would get the admin's tokens. So an
 * approval is only accepted for claude.ai and claude.com (https, no port, no
 * credentials). `extra` is a comma-separated list of further hosts the owner
 * trusts (the CONNECTOR_REDIRECT_HOSTS setting), for another client.
 */
const CLAUDE_HOSTS = ["claude.ai", "claude.com"];

export function isTrustedRedirect(uri: string, extra = ""): boolean {
  let url: URL;
  try {
    url = new URL(uri);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
  const allowed = [...CLAUDE_HOSTS, ...extra.split(",").map((host) => host.trim().toLowerCase()).filter(Boolean)];
  return allowed.includes(url.hostname.toLowerCase());
}
