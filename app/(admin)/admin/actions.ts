"use server";

import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { assertAdmin } from "@/lib/admin/auth";
import { safeNext } from "@/lib/admin/next";
import { isTrustedRedirect } from "@/lib/mcp/redirects";
import { adminHref } from "@/lib/admin/path";
import { slugify } from "@/lib/admin/slug";
import { createDraftCore, deleteDraftCore, savePostCore, type CoreResult, type PostInput } from "@/lib/admin/posts";
import { saveAuthorCore, saveCategoryCore } from "@/lib/admin/taxonomy";
import { serverSupabase } from "@/lib/supabase/server";

/**
 * Every admin mutation. Each action checks the `admins` list on the server
 * before it does anything (assertAdmin), writes with the signed-in user's own
 * session so row level security applies, and then expires the cache tags the
 * change touches, so the public pages show it without a redeploy.
 */

export type ActionResult = { ok: true; message?: string } | { ok: false; message: string };

const fail = (message: string): ActionResult => ({ ok: false, message });

/** Expires the cache tags a change touched, so the public pages show it without a redeploy. */
function expire(result: CoreResult): ActionResult {
  if (!result.ok) return result;
  for (const tag of result.tags) updateTag(tag);
  return { ok: true, message: result.message };
}

/** Must match the cookie named in proxy.ts `config.matcher`. */
const ADMIN_COOKIE = "vom_admin";

/* ------------------------------------------------------------ session */

export async function signIn(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return fail("أدخل البريد الإلكتروني وكلمة المرور");
  const supabase = await serverSupabase();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return fail("البريد الإلكتروني أو كلمة المرور غير صحيحة");
  // Marks this browser as an admin's, so proxy.ts runs for it and keeps the session fresh.
  (await cookies()).set(ADMIN_COOKIE, "1", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
  redirect(safeNext(String(form.get("next") ?? "")) ?? adminHref());
}

export async function signOut() {
  const supabase = await serverSupabase();
  await supabase.auth.signOut();
  (await cookies()).delete(ADMIN_COOKIE);
  redirect(adminHref("login/"));
}

/* ------------------------------------------------------------ connector sign-in */

/**
 * The admin's answer on the connector's consent page (claude.ai asking to manage
 * the site's content). Supabase's OAuth server holds the request; approving or
 * denying it returns the address to send the browser back to.
 */
export async function decideConnector(form: FormData) {
  const { supabase } = await assertAdmin();
  const id = String(form.get("authorization_id") ?? "");
  if (!id) throw new Error("Missing authorization id");
  const decision = form.get("decision") === "approve" ? "approve" : "deny";
  if (decision === "approve") {
    // Any client can register itself with Supabase and choose its own name, so approval is only for known return addresses.
    const { data: details } = await supabase.auth.oauth.getAuthorizationDetails(id);
    if (!details || !("authorization_id" in details) || !isTrustedRedirect(details.redirect_uri, process.env.CONNECTOR_REDIRECT_HOSTS)) throw new Error("This application's return address is not trusted");
  }
  const { data, error } =
    decision === "approve"
      ? await supabase.auth.oauth.approveAuthorization(id, { skipBrowserRedirect: true })
      : await supabase.auth.oauth.denyAuthorization(id, { skipBrowserRedirect: true });
  if (error || !data) throw new Error(error?.message ?? "The request could not be completed");
  redirect(data.redirect_url);
}

/* ------------------------------------------------------------ posts */

export async function createPost(form: FormData) {
  const { supabase } = await assertAdmin();
  const requested = form.get("type");
  const type = requested === "news" || requested === "template" ? requested : "post";
  const lang = form.get("lang") === "en" ? "en" : "ar";
  const result = await createDraftCore(supabase, { type, lang });
  if (!result.ok) throw new Error(result.message);
  redirect(adminHref(`posts/${result.id}/`));
}

export type { PostInput };

export async function savePost(input: PostInput): Promise<ActionResult> {
  const { supabase } = await assertAdmin();
  const result = await savePostCore(supabase, input);
  return expire(result);
}

export async function deleteDraft(form: FormData) {
  const { supabase } = await assertAdmin();
  const result = await deleteDraftCore(supabase, String(form.get("id") ?? ""));
  if (!result.ok) throw new Error(result.message);
  redirect(adminHref());
}

/* ------------------------------------------------------------ categories and authors */

export async function saveCategory(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const { supabase } = await assertAdmin();
  return expire(
    await saveCategoryCore(supabase, {
      id: String(form.get("id") ?? "") || undefined,
      name: String(form.get("name") ?? ""),
      path: String(form.get("path") ?? ""),
      lang: form.get("lang") === "en" ? "en" : "ar",
      seoTitle: String(form.get("seoTitle") ?? ""),
      seoDescription: String(form.get("seoDescription") ?? ""),
      intro: String(form.get("intro") ?? ""),
    }),
  );
}

export async function saveAuthor(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const { supabase } = await assertAdmin();
  return expire(
    await saveAuthorCore(supabase, {
      id: String(form.get("id") ?? "") || undefined,
      name: String(form.get("name") ?? ""),
      slug: String(form.get("slug") ?? ""),
      jobTitle: String(form.get("jobTitle") ?? ""),
      credentials: String(form.get("credentials") ?? ""),
      bio: String(form.get("bio") ?? ""),
      sameAs: String(form.get("sameAs") ?? ""),
    }),
  );
}

/* ------------------------------------------------------------ image uploads */

/**
 * A short-lived address the browser can PUT one WebP image to, straight into
 * the media bucket, under uploads/YYYY/MM/. The content type is fixed in the
 * signature, so nothing but a WebP can be sent with it.
 */
export async function createUploadUrl(name: string): Promise<{ ok: true; uploadUrl: string; publicUrl: string } | { ok: false; message: string }> {
  await assertAdmin();
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) return { ok: false, message: "تخزين الصور غير مهيأ" };
  const stem = slugify(name.replace(/\.[^.]+$/, "")) || "image";
  const now = new Date();
  const key = `uploads/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${stem}-${crypto.randomUUID().slice(0, 8)}.webp`;
  const s3 = new S3Client({
    region: "auto",
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
  });
  const uploadUrl = await getSignedUrl(
    s3,
    new PutObjectCommand({ Bucket: R2_BUCKET, Key: key, ContentType: "image/webp", CacheControl: "public, max-age=31536000, immutable" }),
    { expiresIn: 300, signableHeaders: new Set(["content-type"]) },
  );
  const media = (process.env.MEDIA_BASE_URL || "https://media.getvom.com").replace(/\/$/, "");
  return { ok: true, uploadUrl, publicUrl: `${media}/${encodeURI(key)}` };
}
