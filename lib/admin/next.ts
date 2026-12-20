import { ADMIN_BASE } from "./path.ts";

/**
 * The address to go to after signing in, if it is safe: a path inside the admin
 * and nothing else, so a sign-in link cannot send anyone to another site. Used
 * by the connector's consent page, which needs the admin to sign in first.
 */
export function safeNext(next: string | null | undefined): string | null {
  if (typeof next !== "string" || next.length > 500) return null;
  if (next !== ADMIN_BASE && !next.startsWith(`${ADMIN_BASE}/`)) return null;
  if (/[\\\x00-\x1f%]|\/\//.test(next.split("?")[0])) return null;
  if (/[\\\x00-\x1f]/.test(next)) return null;
  return next;
}
