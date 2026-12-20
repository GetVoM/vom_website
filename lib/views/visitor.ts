import { createHmac } from "node:crypto";

/**
 * Telling visitors apart for the article view counter, without keeping who
 * they are. A visitor is a keyed hash of their address and browser; the
 * database stores only bits set by that hash (see the post_views migration),
 * never the address. Pure, so `pnpm test` covers it.
 */

/** Size of each post's filter: 65,536 bits (8,192 bytes), three bits per visitor. */
export const FILTER_BITS = 65536;

export function visitorHash(ip: string, userAgent: string, secret: string): Buffer {
  return createHmac("sha256", secret).update(`${ip}|${userAgent}`).digest();
}

/** Three positions in the filter, from the first six bytes of the hash. Must match record_view in SQL. */
export function bloomPositions(hash: Buffer): [number, number, number] {
  return [hash.readUInt16BE(0), hash.readUInt16BE(2), hash.readUInt16BE(4)];
}

const BOT = /bot|crawl|spider|slurp|headless|phantom|lighthouse|pagespeed|preview|monitor|fetch|curl|wget|python|java\b|go-http|axios|node-|okhttp|httpclient|facebookexternalhit|embedly|whatsapp|telegram|skype|discord|slack|pingdom|uptime|gtmetrix/i;

/** An empty user agent, or one that names a crawler, a script or a link previewer. */
export function isBot(userAgent: string): boolean {
  return userAgent.trim() === "" || BOT.test(userAgent);
}

/** The visitor's address: the first one in x-forwarded-for (Vercel sets it), else x-real-ip. */
export function clientIp(headers: Headers): string | null {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || null;
}
