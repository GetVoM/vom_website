# Blog connector (MCP) and article views: design

Date: 2026-12-20. Status: approved by the owner in conversation ("go with your picks and build everything"). Two projects, built in this order: the connector, then the counter.

## Intent

- **Connector.** The owner wants to manage the site's dynamic content from claude.ai as a custom connector: full create, read, update and delete over posts (posts, news, templates), categories and authors, read access to leads, and image upload to R2 so Claude can use images in articles.
- **Views.** The owner wants to know how many people viewed each article. A total per article, based on IP address, not strict. No per-day rows, because the database is on the Supabase free plan.

## Goals

- Everything the connector does goes through the same rules as `/admin` (published paths never change, published posts are never deleted, body HTML is sanitised and rendered the same way, cache tags are expired). One shared module, so the editor and Claude cannot drift apart.
- Row level security stays the gate: the connector acts as the signed-in admin user, never with the service role key.
- The view counter never grows: storage is fixed at about 8 KB per post.

## Non-goals and anti-goals

- Not a way to edit code-owned pages (guides, tools, sectors, pricing). Those ship with a deploy.
- No hard delete of published posts, no lead deletion or editing, no admin-list changes, no raw SQL tool. Claude must not be able to do something the editor refuses.
- No raw IP address stored. No per-visitor or per-day rows. No third-party counter. No public "N readers" line (owner's call can change this later).
- Anti-goal: a counter that costs performance budget (client JS, LCP) or inflates from crawlers.

## Approaches considered

Connector: (1) a route in this app, (2) a separate service, (3) the generic Supabase MCP. Picked (1): one deploy, shared rules, R2 keys already present. (2) duplicates every rule; (3) skips the rules.
Views: (A) plain counter, (B) fixed-size per-post Bloom filter of hashed visitors, (C) read PostHog. Picked (B): IP-based as asked, no growth. Its cost is that it undercounts slightly on very popular posts (see Views).

## Connector design

- **Endpoint:** `https://getvom.com/api/mcp` (`app/api/mcp/route.ts`), stateless streamable HTTP, built with `mcp-handler` and the MCP TypeScript SDK. `/api` is already excluded from the Arabic rewrite.
- **Auth:** Supabase Auth as the OAuth 2.1 authorization server (public beta). claude.ai discovers it through `/.well-known/oauth-protected-resource/api/mcp` (served by this app, pointing at `https://<ref>.supabase.co/auth/v1`), registers itself with dynamic client registration, and sends the admin to a consent page hosted here: `/<admin>/oauth/consent`, behind the existing admin login (the login gains a safe `next` return). The MCP route verifies the bearer token with `supabase.auth.getClaims(token)`, checks the user is on the `admins` list, and queries as that user so RLS applies. A non-admin who completes the flow gets nothing.
- **Shared rules:** the post, category and author logic in `app/(admin)/admin/actions.ts` moves to `lib/admin/` as functions that take a Supabase client and return `{ ok, message, tags }`. The server actions call them and `updateTag` the tags; the MCP route calls them and `revalidateTag(tag, "max")` (`updateTag` is Server Actions only).
- **Body format:** Claude reads and writes HTML. The server converts HTML to the editor's TipTap JSON with the editor's own extensions, then through `renderPostBody`, so stored content is identical to an editor save. `update_post` also takes `body_edits` (find and replace pairs, each must match once) so a one-word SEO fix does not resend a 3,000-word article.
- **Tools** (each marked read-only, or destructive where it deletes or publishes, so claude.ai asks for approval):
  - Posts: `list_posts` (type, lang, status, category, text search, paging, views), `get_post` (by id or path), `create_post`, `update_post` (partial), `publish_post`, `unpublish_post`, `delete_draft` (drafts never published only).
  - Categories: `list_categories`, `save_category`, `delete_category` (refused while posts use it).
  - Authors: `list_authors`, `save_author`, `delete_author` (refused while posts use it).
  - Leads: `list_leads` (form and date filters, paged). Read-only.
  - Images: `upload_image` (below).
  - Views: `top_posts_by_views`; `list_posts` and `get_post` carry each post's total.
- **upload_image:** takes an `https` image URL (and, for small images (3 MB decoded), a base64 option). The server fetches it (https only, DNS-resolved address must be public, 15 MB cap, timeout, image content types only), rotates by EXIF, caps width at 1600 px, encodes WebP quality 80, and writes `uploads/YYYY/MM/<slug>-<id>.webp` to R2 with the same cache headers as the editor. It returns the public URL, width and height (the post's `coverWidth` and `coverHeight`). It does not make the smaller copies: `lib/images/media-manifest.json` lives in the repo, so the site only uses extra sizes after `pnpm optimize:media --upload` regenerates the manifest and a deploy ships it, and that script already makes every copy and the share image for any published post's image. Until then the image is served as uploaded (at most 1600 px wide), which works. The tool's reply reminds Claude and the owner of that step. (Settled during planning: generating copies at upload would add code the script makes redundant.)

## Views design

- **Storage** (migration): table `post_views (post_id uuid primary key references posts on delete cascade, total bigint not null default 0, seen bytea not null)`. `seen` is a 65,536-bit Bloom filter (8,192 bytes), three bit positions per visitor. About 1.9 MB for 230 posts. RLS on; admins may select; nobody else has a grant. A `record_view(post_id, visitor_hash)` function (security definer, executable by the service role only) checks the post is published, tests the three bits, and if any is clear sets them and adds 1 to `total`. Row-locked, so concurrent views do not double count.
- **Accuracy:** false positives make it undercount: about 1% at 5,000 distinct visitors on one post, about 20% at 20,000. A post that gets that big can have its filter enlarged later. Total views are lifetime, so the secret never rotates.
- **Beacon:** a tiny client component on article pages (posts, news, templates) posts the post id to `/api/views` once the page is idle, once per browser per post (a localStorage flag), only on the production hostname. No effect on LCP or CLS.
- **Route:** `/api/views` takes the IP from the request headers, drops obvious bots by user agent, hashes `HMAC(secret, ip + "|" + user agent)`, and calls `record_view` with the service role key (server only). The secret is `VIEWS_SECRET`, falling back to one derived from the service role key so nothing blocks on a new variable. The raw IP is never stored or logged.
- **Where it shows:** a Views column in the admin post list, and the connector tools above.

## Constraints that bite

- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` must pass; the CSP needs no change (same-origin beacon, R2 fetch is server side).
- `sharp` moves from devDependencies to dependencies (used at runtime now).
- Migrations go in `supabase/migrations/`, applied through the Supabase MCP, then `lib/supabase/types.ts` regenerated. Applying them touches the live database, so I apply them only after the file is written and reviewed, and say so.
- Steps only the owner can do (the Supabase dashboard and the connector screen): enable the OAuth server and dynamic registration, set the consent page address, add the connector in claude.ai. I will give the exact values at the end.

## Left to the builder

Exact tool argument names, error wording, the consent page's look (it follows the admin's), the bot user-agent list, and test cases. Tests: pure parts only (Bloom positions and the hash, the URL guard, the body-edit matcher, HTML to JSON round trip), in `lib/**/*.test.ts`, run by `pnpm test`.

## Changes after the build review (2026-12-20)

An independent review found and the build fixed: drafts with no stored body failing every post tool (a missing body now reads as empty); `save_category` and `save_author` erasing fields left out (partial updates now merge, `lib/mcp/merge.ts`); the consent page trusting a client's self-declared name (approval now needs a claude.ai or claude.com return address); delete guards that deleted when their own check failed; a publish date on a placeholder path freezing a draft; a new cover keeping the old cover's size; GET on the connector holding a function open; IPv6 forms (NAT64, 6to4, IPv4-compatible) passing the address guard. Left as known limits: a scripted caller can inflate and eventually saturate one post's view filter (the owner accepted a non-strict counter), and deleting an empty category that the URL contract still lists would 404 it.
