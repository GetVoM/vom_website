/**
 * The input rules for posts, categories and authors, shared by the admin's
 * server actions and the connector (lib/mcp). Pure: no path aliases and no
 * server-only imports, so `pnpm test` can load it with Node.
 */
import { z } from "zod";

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null);

export const optionalId = z
  .string()
  .uuid()
  .nullable()
  .or(z.literal("").transform(() => null));

export const postInput = z.object({
  id: z.string().uuid(),
  title: z.string().trim().max(300),
  path: z
    .string()
    .trim()
    .max(400)
    .regex(/^\/[^\s?#]*\/$/, "المسار يبدأ وينتهي بشرطة مائلة، مثل ‎/accounting/ميزان-المراجعة/")
    // Addresses the site cannot serve as a post: a dot (read as a file), percent-encoding (paths are stored decoded),
    // doubled slashes, and the prefixes other routes own.
    .refine((path) => !/[.%]|\/\//.test(path), "المسار لا يحتوي على نقطة أو ترميز ‎%‎ أو شرطتين متتاليتين")
    .refine((path) => !/^\/(?:ar|api|admin|_next|author|tools|blog|feed|sitemap|wp-content)\//.test(path) && !/\/page\/\d+\/$/.test(path), "هذا المسار محجوز لصفحات أخرى في الموقع"),
  lang: z.enum(["ar", "en"]),
  seoTitle: optionalText(200),
  seoDescription: optionalText(400),
  excerpt: optionalText(600),
  coverImage: optionalText(1000),
  coverAlt: optionalText(300),
  coverWidth: z.number().int().positive().nullable(),
  coverHeight: z.number().int().positive().nullable(),
  primaryCategoryId: optionalId,
  categoryIds: z.array(z.string().uuid()).max(30),
  authorId: optionalId,
  reviewedById: optionalId,
  alternatePostId: optionalId,
  publishedAt: z.string().datetime({ offset: true }).nullable(),
  content: z.unknown(),
  /** What to do with the status: keep it, publish, or take the post back to draft. */
  intent: z.enum(["save", "publish", "unpublish"]),
});

export type PostInput = z.input<typeof postInput>;

export const categoryInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "أدخل اسم التصنيف").max(120),
  path: z.string().trim().regex(/^\/[^\s?#]*\/$/, "المسار يبدأ وينتهي بشرطة مائلة، مثل ‎/accounting/"),
  lang: z.enum(["ar", "en"]),
  seoTitle: optionalText(200),
  seoDescription: optionalText(400),
  intro: optionalText(2000),
});

export type CategoryInput = z.input<typeof categoryInput>;

export const authorInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "أدخل الاسم").max(120),
  slug: z.string().trim().regex(/^[\p{L}\p{N}-]+$/u, "المعرّف حروف وأرقام وشرطات فقط"),
  jobTitle: optionalText(200),
  credentials: optionalText(400),
  bio: optionalText(3000),
  /** Profile links, separated by whitespace. */
  sameAs: z.string().max(2000),
});

export type AuthorInput = z.input<typeof authorInput>;
