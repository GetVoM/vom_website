import "server-only";
import type { AuthorInput, CategoryInput, PostInput } from "../admin/schemas.ts";
import { applyBodyEdits, bodyToHtml, EMPTY_DOC, htmlToBody } from "../editor/html.ts";

/**
 * How the connector's partial updates combine with what is stored: a field left
 * out keeps its stored value, `null` clears it. (The shared save rules take a
 * whole record, as the admin's forms send one.)
 */

/** The fields create_post and update_post accept, as the tool receives them. */
export type PostChanges = {
  title?: string;
  path?: string;
  lang?: "ar" | "en";
  seo_title?: string | null;
  seo_description?: string | null;
  excerpt?: string | null;
  cover_image?: string | null;
  cover_alt?: string | null;
  cover_width?: number | null;
  cover_height?: number | null;
  primary_category_id?: string | null;
  category_ids?: string[];
  author_id?: string | null;
  reviewed_by_id?: string | null;
  alternate_post_id?: string | null;
  published_at?: string | null;
  body_html?: string;
  body_edits?: { find: string; replace: string }[];
};

/** The merged post, or a message saying why the change cannot be made. */
export function mergePost(base: PostInput, changes: PostChanges): PostInput | string {
  const next: PostInput = { ...base, content: base.content ?? EMPTY_DOC };
  if (changes.title !== undefined) next.title = changes.title;
  if (changes.path !== undefined) next.path = changes.path;
  if (changes.lang !== undefined) next.lang = changes.lang;
  if (changes.seo_title !== undefined) next.seoTitle = changes.seo_title ?? "";
  if (changes.seo_description !== undefined) next.seoDescription = changes.seo_description ?? "";
  if (changes.excerpt !== undefined) next.excerpt = changes.excerpt ?? "";
  if (changes.cover_alt !== undefined) next.coverAlt = changes.cover_alt ?? "";
  if (changes.cover_image !== undefined) {
    next.coverImage = changes.cover_image ?? "";
    // The old cover's size does not describe a new cover: drop it unless the new size is given.
    if (next.coverImage !== (base.coverImage ?? "")) {
      next.coverWidth = null;
      next.coverHeight = null;
    }
  }
  if (changes.cover_width !== undefined) next.coverWidth = changes.cover_width;
  if (changes.cover_height !== undefined) next.coverHeight = changes.cover_height;
  if (changes.primary_category_id !== undefined) next.primaryCategoryId = changes.primary_category_id;
  if (changes.category_ids !== undefined) next.categoryIds = changes.category_ids;
  if (changes.author_id !== undefined) next.authorId = changes.author_id;
  if (changes.reviewed_by_id !== undefined) next.reviewedById = changes.reviewed_by_id;
  if (changes.alternate_post_id !== undefined) next.alternatePostId = changes.alternate_post_id;
  if (changes.published_at !== undefined) next.publishedAt = changes.published_at;
  // A date on a post with no real path would freeze it: it could be neither published nor deleted.
  if (changes.published_at && next.path.includes("/draft-")) return "Give the post a real path before setting a publish date";
  if (changes.body_html !== undefined && changes.body_edits !== undefined) return "Send body_html or body_edits, not both";
  if (changes.body_html !== undefined) next.content = htmlToBody(changes.body_html).json;
  if (changes.body_edits !== undefined) {
    const edited = applyBodyEdits(bodyToHtml(next.content), changes.body_edits);
    if (!edited.ok) return edited.message;
    next.content = htmlToBody(edited.html).json;
  }
  return next;
}

type CategoryRow = { id: string; name: string; path: string; lang: string; seo_title: string | null; seo_description: string | null; intro: string | null };
type CategoryChanges = { id: string; name?: string; path?: string; lang?: "ar" | "en"; seo_title?: string | null; seo_description?: string | null; intro?: string | null };

export function mergeCategory(row: CategoryRow, changes: CategoryChanges): CategoryInput {
  return {
    id: row.id,
    name: changes.name ?? row.name,
    // An existing category keeps its address whatever is sent.
    path: row.path,
    lang: changes.lang ?? (row.lang === "en" ? "en" : "ar"),
    seoTitle: changes.seo_title === undefined ? (row.seo_title ?? "") : (changes.seo_title ?? ""),
    seoDescription: changes.seo_description === undefined ? (row.seo_description ?? "") : (changes.seo_description ?? ""),
    intro: changes.intro === undefined ? (row.intro ?? "") : (changes.intro ?? ""),
  };
}

type AuthorRow = { id: string; slug: string; name: string; job_title: string | null; credentials: string | null; bio: string | null; same_as: string[] };
type AuthorChanges = { id: string; name?: string; slug?: string; job_title?: string | null; credentials?: string | null; bio?: string | null; same_as?: string[] };

export function mergeAuthor(row: AuthorRow, changes: AuthorChanges): AuthorInput {
  return {
    id: row.id,
    name: changes.name ?? row.name,
    // An existing author keeps their address (/author/<slug>/).
    slug: row.slug,
    jobTitle: changes.job_title === undefined ? (row.job_title ?? "") : (changes.job_title ?? ""),
    credentials: changes.credentials === undefined ? (row.credentials ?? "") : (changes.credentials ?? ""),
    bio: changes.bio === undefined ? (row.bio ?? "") : (changes.bio ?? ""),
    sameAs: (changes.same_as ?? row.same_as).join(" "),
  };
}
