import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { fail, type CoreResult } from "./posts";
import { authorInput, categoryInput, type AuthorInput, type CategoryInput } from "./schemas";
import { slugify } from "./slug";

export { authorInput, categoryInput, type AuthorInput, type CategoryInput } from "./schemas";

type Client = SupabaseClient<Database>;

export async function saveCategoryCore(supabase: Client, input: CategoryInput): Promise<CoreResult> {
  const parsed = categoryInput.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "البيانات غير صالحة");
  const { id, name, path, lang, seoTitle, seoDescription, intro } = parsed.data;
  const row = { name, lang, seo_title: seoTitle, seo_description: seoDescription, intro };
  // An existing category keeps its address; only a new one takes the path given.
  const { error } = id
    ? await supabase.from("categories").update(row).eq("id", id)
    : await supabase.from("categories").insert({ ...row, path, slug: path.split("/").filter(Boolean).at(-1) ?? slugify(name) });
  if (error) return fail(error.code === "23505" ? "هذا المسار مستخدم في تصنيف آخر" : `تعذّر الحفظ: ${error.message}`);
  return { ok: true, message: "حُفظ التصنيف", tags: ["categories", "posts", ...(id ? [`category-${id}`] : [])] };
}

export async function saveAuthorCore(supabase: Client, input: AuthorInput): Promise<CoreResult> {
  const parsed = authorInput.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "البيانات غير صالحة");
  const { id, name, slug, jobTitle, credentials, bio, sameAs } = parsed.data;
  const links = sameAs.split(/\s+/).filter(Boolean);
  if (!links.every((link) => /^https:\/\//.test(link))) return fail("روابط الحسابات تبدأ بـ https://");
  const row = { name, job_title: jobTitle, credentials, bio, same_as: links };
  // An existing author keeps their address (/author/<slug>/).
  const { error } = id ? await supabase.from("authors").update(row).eq("id", id) : await supabase.from("authors").insert({ ...row, slug });
  if (error) return fail(error.code === "23505" ? "هذا المعرّف مستخدم" : `تعذّر الحفظ: ${error.message}`);
  return { ok: true, message: "حُفظ الكاتب", tags: ["authors", "posts"] };
}

/** A category is removed only when no post uses it, so no page loses its topic. */
export async function deleteCategoryCore(supabase: Client, id: string): Promise<CoreResult> {
  const [linked, primary] = await Promise.all([
    supabase.from("post_categories").select("post_id", { count: "exact", head: true }).eq("category_id", id),
    supabase.from("posts").select("id", { count: "exact", head: true }).eq("primary_category_id", id),
  ]);
  // If the check itself failed, nothing is deleted: the foreign keys would strip the category from published posts.
  if (linked.error || primary.error || linked.count === null || primary.count === null) return fail("تعذّر التحقق من استخدام التصنيف، لم يُحذف شيء");
  if (linked.count > 0 || primary.count > 0) return fail("لا يُحذف تصنيف تستخدمه مقالات");
  const { data, error } = await supabase.from("categories").delete().eq("id", id).select("id");
  if (error) return fail(error.message);
  if (!data || data.length === 0) return fail("لم يُعثر على التصنيف");
  return { ok: true, message: "حُذف التصنيف", tags: ["categories", "posts", `category-${id}`] };
}

/** An author is removed only when no post names them as author or reviewer. */
export async function deleteAuthorCore(supabase: Client, id: string): Promise<CoreResult> {
  const { count, error: checkError } = await supabase.from("posts").select("id", { count: "exact", head: true }).or(`author_id.eq.${id},reviewed_by_id.eq.${id}`);
  // If the check itself failed, nothing is deleted: the foreign keys would strip the author from published posts.
  if (checkError || count === null) return fail("تعذّر التحقق من مقالات الكاتب، لم يُحذف شيء");
  if (count > 0) return fail("لا يُحذف كاتب لديه مقالات");
  const { data, error } = await supabase.from("authors").delete().eq("id", id).select("id");
  if (error) return fail(error.message);
  if (!data || data.length === 0) return fail("لم يُعثر على الكاتب");
  return { ok: true, message: "حُذف الكاتب", tags: ["authors", "posts"] };
}
