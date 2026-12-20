import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { renderPostBody } from "@/lib/editor/render";
import type { Database, Json } from "@/lib/supabase/types";
import { slugify } from "./slug";
import { postInput, type PostInput } from "./schemas";

export { postInput, type PostInput } from "./schemas";

/**
 * The post rules, shared by the admin's server actions and the connector. Each
 * function writes with the client it is given (the signed-in admin's, so row
 * level security applies) and returns the cache tags the change touches. The
 * caller expires them: `updateTag` in a server action, `revalidateTag(tag,
 * "max")` anywhere else.
 */
export type CoreResult = { ok: true; message: string; tags: string[] } | { ok: false; message: string };

export const fail = (message: string): { ok: false; message: string } => ({ ok: false, message });

type Client = SupabaseClient<Database>;

export async function createDraftCore(supabase: Client, { type, lang }: { type: "post" | "news" | "template"; lang: "ar" | "en" }): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const key = crypto.randomUUID().slice(0, 8);
  const { data, error } = await supabase
    .from("posts")
    .insert({ type, lang, title: "", slug: `draft-${key}`, path: `${lang === "en" ? "/en" : ""}/draft-${key}/`, status: "draft" })
    .select("id")
    .single();
  if (error) return fail(error.message);
  return { ok: true, id: data.id };
}

export async function savePostCore(supabase: Client, input: PostInput): Promise<CoreResult> {
  const parsed = postInput.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "البيانات غير صالحة");
  const post = parsed.data;

  const { data: current, error: readError } = await supabase
    .from("posts")
    .select("id, status, path, published_at, primary_category_id, type")
    .eq("id", post.id)
    .maybeSingle();
  if (readError || !current) return fail("لم يُعثر على المقال");

  const everPublished = current.published_at !== null;
  // A published address is indexed and linked to: it does not change from here.
  if (everPublished && post.path !== current.path) return fail("لا يمكن تغيير مسار مقال سبق نشره. أي تغيير يحتاج إلى تحويل 301");
  if (post.lang === "en" !== post.path.startsWith("/en/")) return fail("مسار المقال الإنجليزي يبدأ بـ ‎/en/‎ والعربي لا يبدأ به");

  const publishing = post.intent === "publish";
  const status = post.intent === "save" ? current.status : publishing ? "published" : "draft";
  if (status === "published") {
    if (!post.title) return fail("أضف عنواناً قبل النشر");
    if (post.path.includes("/draft-")) return fail("حدّد مسار المقال قبل النشر");
  }

  let body;
  try {
    body = renderPostBody(post.content);
  } catch {
    return fail("تعذّر حفظ محتوى المقال");
  }
  const now = new Date().toISOString();
  const categoryIds = [...new Set([...post.categoryIds, ...(post.primaryCategoryId ? [post.primaryCategoryId] : [])])];

  const { error } = await supabase
    .from("posts")
    .update({
      title: post.title,
      path: post.path,
      slug: post.path.split("/").filter(Boolean).at(-1) ?? slugify(post.title),
      lang: post.lang,
      seo_title: post.seoTitle,
      seo_description: post.seoDescription,
      excerpt: post.excerpt,
      cover_image: post.coverImage,
      cover_alt: post.coverAlt,
      cover_width: post.coverImage ? post.coverWidth : null,
      cover_height: post.coverImage ? post.coverHeight : null,
      primary_category_id: post.primaryCategoryId,
      author_id: post.authorId,
      reviewed_by_id: post.reviewedById,
      alternate_post_id: post.alternatePostId,
      content_json: body.json as Json,
      content_html: body.html,
      status,
      published_at: status === "published" ? (post.publishedAt ?? current.published_at ?? now) : (post.publishedAt ?? current.published_at),
      // "Last reviewed" on the page: the moment a published post was last saved.
      ...(status === "published" && { modified_at: now }),
    })
    .eq("id", post.id);
  if (error) return fail(error.code === "23505" ? "هذا المسار مستخدم في مقال آخر" : `تعذّر الحفظ: ${error.message}`);

  const { error: unlinkError } = await supabase.from("post_categories").delete().eq("post_id", post.id);
  if (unlinkError) return fail(`تعذّر حفظ التصنيفات: ${unlinkError.message}`);
  if (categoryIds.length > 0) {
    const { error: linkError } = await supabase.from("post_categories").insert(categoryIds.map((category_id) => ({ post_id: post.id, category_id })));
    if (linkError) return fail(`تعذّر حفظ التصنيفات: ${linkError.message}`);
  }

  // Only what the public can see needs refreshing: a draft that stays a draft touches nothing.
  const tags: string[] = [];
  if (status === "published" || current.status === "published") {
    tags.push(`post-${post.id}`, "posts");
    for (const id of new Set([...categoryIds, ...(current.primary_category_id ? [current.primary_category_id] : [])])) tags.push(`category-${id}`);
  }
  return { ok: true, message: publishing ? "نُشر المقال" : post.intent === "unpublish" ? "أُعيد المقال إلى المسودات" : "حُفظ", tags };
}

/** Published posts are never deleted from here: their address must keep answering. */
export async function deleteDraftCore(supabase: Client, id: string): Promise<CoreResult> {
  const { data, error } = await supabase.from("posts").delete().eq("id", id).eq("status", "draft").is("published_at", null).select("id");
  if (error) return fail(error.message);
  if (!data || data.length === 0) return fail("لا يُحذف إلا مقال لم يُنشر قط");
  return { ok: true, message: "حُذفت المسودة", tags: [] };
}
