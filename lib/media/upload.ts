import "server-only";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import sharp from "sharp";
import { slugify } from "../admin/slug.ts";

/**
 * Taking an image from a web address (or bytes) and putting it in the media
 * bucket as the editor would: WebP, at most 1600 px wide, under
 * uploads/YYYY/MM/. Used by the connector's upload_image tool. The address is
 * fetched by the server, so it is checked first: https only, and every address
 * it resolves to (and every redirect hop) must be public.
 *
 * Known limit: the address is resolved once here and again by fetch, so a
 * hostile DNS server could answer differently the second time. Whatever comes
 * back is re-encoded as an image and stored at a public address, so an answer
 * that is not a decodable image is discarded; the guards above are what keep
 * internal services out of reach.
 */

const MAX_BYTES = 15 * 1024 * 1024;
const MAX_WIDTH = 1600;
const MAX_REDIRECTS = 3;
/** Raster formats only: an SVG can reference other files when rendered. */
const IMAGE_TYPES = /^image\/(jpeg|png|webp|gif|avif|tiff)\b/i;

/** The eight 16-bit groups of an IPv6 address, or null when it does not parse. */
function ipv6Groups(ip: string): number[] | null {
  let text = ip.split("%")[0];
  // A dotted IPv4 tail (::ffff:1.2.3.4) is two groups.
  const dotted = text.match(/^(.*:)(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) {
    const parts = dotted[2].split(".").map(Number);
    if (parts.some((part) => part > 255)) return null;
    text = `${dotted[1]}${((parts[0] << 8) | parts[1]).toString(16)}:${((parts[2] << 8) | parts[3]).toString(16)}`;
  }
  const [head, tail, extra] = text.split("::");
  if (extra !== undefined) return null;
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const missing = 8 - left.length - right.length;
  if (tail === undefined ? left.length !== 8 : missing < 0) return null;
  const groups = [...left, ...(tail === undefined ? [] : Array(missing).fill("0")), ...right].map((group) => Number.parseInt(group, 16));
  return groups.length === 8 && groups.every((group) => Number.isInteger(group) && group >= 0 && group <= 0xffff) ? groups : null;
}

const v4 = (high: number, low: number) => `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`;

/** True for addresses that are not on the public internet, including IPv4 addresses wrapped in IPv6 (mapped, compatible, NAT64, 6to4). */
export function isPrivateAddress(address: string): boolean {
  const ip = address.toLowerCase();
  const family = isIP(ip);
  if (family === 4) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) || a >= 224;
  }
  if (family === 6) {
    const g = ipv6Groups(ip);
    if (!g) return true;
    const [g0, g1, g2, g3, g4, g5, g6, g7] = g;
    if (g.every((group) => group === 0) || (g.slice(0, 7).every((group) => group === 0) && g7 === 1)) return true; // :: and ::1
    if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && (g5 === 0xffff || g5 === 0)) return isPrivateAddress(v4(g6, g7)); // ::ffff:a.b.c.d and the old ::a.b.c.d
    if (g0 === 0x64 && g1 === 0xff9b && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) return isPrivateAddress(v4(g6, g7)); // NAT64
    if (g0 === 0x2002) return isPrivateAddress(v4(g1, g2)); // 6to4
    return (g0 & 0xfe00) === 0xfc00 || (g0 & 0xffc0) === 0xfe80 || (g0 & 0xffc0) === 0xfec0 || (g0 & 0xff00) === 0xff00;
  }
  return true;
}

/** Throws unless the address is plain https on port 443 and only resolves to public addresses. */
export async function assertPublicHttpsUrl(value: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("The image address is not a valid URL");
  }
  if (url.protocol !== "https:") throw new Error("The image address must start with https://");
  if (url.username || url.password) throw new Error("The image address must not contain a username or password");
  if (url.port && url.port !== "443") throw new Error("The image address must use the standard https port");
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) throw new Error("The image address must be on the public internet");
  if (isIP(host)) {
    if (isPrivateAddress(host)) throw new Error("The image address must be on the public internet");
    return url;
  }
  let records;
  try {
    records = await lookup(host, { all: true });
  } catch {
    throw new Error("The image address could not be resolved");
  }
  if (records.length === 0 || records.some((record) => isPrivateAddress(record.address))) throw new Error("The image address must be on the public internet");
  return url;
}

/** Downloads an image: follows a few redirects (each one re-checked), raster types only, capped in size and time. */
export async function fetchImage(value: string, { maxBytes = MAX_BYTES, timeoutMs = 15000 }: { maxBytes?: number; timeoutMs?: number } = {}): Promise<Buffer> {
  let url = await assertPublicHttpsUrl(value);
  const signal = AbortSignal.timeout(timeoutMs);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const response = await fetch(url, { redirect: "manual", signal, headers: { accept: "image/*", "user-agent": "VoM-media-fetch/1.0" } });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error("The image address redirected without a destination");
      url = await assertPublicHttpsUrl(new URL(location, url).toString());
      continue;
    }
    if (!response.ok) throw new Error(`The image address answered ${response.status}`);
    if (!IMAGE_TYPES.test(response.headers.get("content-type") ?? "")) throw new Error("The address is not a JPEG, PNG, WebP, GIF, AVIF or TIFF image");
    if (Number(response.headers.get("content-length") ?? 0) > maxBytes) throw new Error(`The image is larger than ${Math.round(maxBytes / 1024 / 1024)} MB`);
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
      size += chunk.length;
      if (size > maxBytes) throw new Error(`The image is larger than ${Math.round(maxBytes / 1024 / 1024)} MB`);
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }
  throw new Error("The image address redirected too many times");
}

/** Rotates by EXIF, caps the width at 1600 px (never enlarging) and encodes WebP at quality 80. */
export async function processImage(input: Buffer): Promise<{ data: Buffer; width: number; height: number }> {
  try {
    const { data, info } = await sharp(input, { limitInputPixels: 50_000_000 })
      .rotate()
      .resize({ width: MAX_WIDTH, withoutEnlargement: true })
      .webp({ quality: 80, effort: 6 })
      .toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  } catch {
    throw new Error("The file is not an image the site can read");
  }
}

/** Writes the WebP to the media bucket under uploads/YYYY/MM/, with the editor's cache headers, and returns its public address. */
export async function uploadToMedia(data: Buffer, name: string): Promise<{ key: string; publicUrl: string }> {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) throw new Error("Image storage is not configured");
  const stem = slugify(name.replace(/\.[^.]+$/, "")) || "image";
  const now = new Date();
  const key = `uploads/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${stem}-${crypto.randomUUID().slice(0, 8)}.webp`;
  const s3 = new S3Client({
    region: "auto",
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
  });
  await s3.send(new PutObjectCommand({ Bucket: R2_BUCKET, Key: key, Body: data, ContentType: "image/webp", CacheControl: "public, max-age=31536000, immutable" }));
  const media = (process.env.MEDIA_BASE_URL || "https://media.getvom.com").replace(/\/$/, "");
  return { key, publicUrl: `${media}/${encodeURI(key)}` };
}
