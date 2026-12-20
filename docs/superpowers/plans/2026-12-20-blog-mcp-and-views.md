# Blog connector (MCP) and article views Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A claude.ai custom connector that manages posts, categories, authors, leads (read) and image uploads, plus a lifetime views total per article.

**Architecture:** One MCP route in this Next.js app, authenticated by Supabase Auth's OAuth 2.1 server, acting as the signed-in admin so RLS applies. Post, category and author rules move out of the server actions into a shared module both call. Views are a fixed-size Bloom filter per post in Supabase, written by a service-role API route.

**Tech Stack:** Next.js 16.4.6 (route handlers, `updateTag` in actions, `revalidateTag(tag, "max")` elsewhere), Supabase (RLS, SQL migrations), `mcp-handler` + MCP TypeScript SDK, Tiptap (`@tiptap/html/server`), sharp, `@aws-sdk/client-s3`, zod 4, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-20-blog-mcp-and-views-design.md`

## Global Constraints

- Published post paths never change; published posts are never deleted; connector deletes are drafts-never-published only (categories and authors only when unreferenced). Leads are read-only.
- The connector uses the signed-in user's token and RLS. The service role key is used only by `/api/views`.
- Post bodies are stored exactly as the editor stores them: `renderPostBody` output (`content_json` + `content_html`).
- Views storage is fixed: 65,536-bit filter (8,192 bytes) per post, 3 bit positions; no raw IP stored; no per-day or per-visitor rows.
- Site copy ends lines without a closing full stop (admin and tool messages follow the existing Arabic admin wording); no new brand colours; no new client JS beyond a beacon of a few lines.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` pass. Do not commit unless the owner asks.
- Migrations are SQL files in `supabase/migrations/`; types regenerated after applying.

## Review Focus

- A published post's path sent to `update_post` with a different value is refused, not silently ignored.
- `body_edits` where `find` matches zero or several times fails with a clear message and changes nothing.
- HTML containing `<script>`, `onerror=` or `javascript:` links stored through `update_post` is stripped like an editor save.
- `upload_image` given `http://`, `localhost`, `169.254.169.254`, a redirect to a private address, a non-image, or a file over 15 MB is refused before anything is written to R2.
- The same visitor hitting `/api/views` twice counts once; a crawler user agent counts zero; an unpublished or unknown post id returns 404 and writes nothing.
- A bearer token for a user who is not in `admins` gets 403 from `/api/mcp`, and an expired or missing token gets 401 with `WWW-Authenticate` naming the resource metadata.

---

### Task 1: Shared content rules

**Files:**
- Create: `lib/admin/posts.ts`, `lib/admin/taxonomy.ts`, `lib/admin/posts.test.ts`
- Modify: `app/(admin)/admin/actions.ts` (post, category, author actions call the shared functions)

**Interfaces:**
- Produces (`lib/admin/posts.ts`): `postInput` (the existing zod schema), `type PostInput`, `type CoreResult = { ok: true; message: string; tags: string[] } | { ok: false; message: string }`, `savePostCore(supabase: SupabaseClient<Database>, input: PostInput): Promise<CoreResult>`, `createDraftCore(supabase, { type, lang }): Promise<{ ok: true; id: string } | { ok: false; message: string }>`, `deleteDraftCore(supabase, id: string): Promise<CoreResult>`.
- Produces (`lib/admin/taxonomy.ts`): `categoryInput`, `authorInput` (zod), `saveCategoryCore(supabase, input): Promise<CoreResult>`, `saveAuthorCore(supabase, input): Promise<CoreResult>`, `deleteCategoryCore(supabase, id): Promise<CoreResult>`, `deleteAuthorCore(supabase, id): Promise<CoreResult>` (the delete ones refuse while any post references the row).
- Behaviour is exactly today's `savePost`, `saveCategory`, `saveAuthor`, `deleteDraft` (same messages, same checks, same tag lists); the only change is that tags are returned instead of `updateTag` being called.

- [ ] **Step 1: Write failing tests in `lib/admin/posts.test.ts`:** `postInput` rejects a path without trailing slash, a path containing `.`, `%` or `//`, and each reserved prefix (`/api/`, `/admin/`, `/author/`, `/tools/`, `/blog/`); accepts `/accounting/ميزان-المراجعة/`; rejects `intent` outside save, publish, unpublish.
- [ ] **Step 2: Run `pnpm test`.** Expected: FAIL, module not found.
- [ ] **Step 3: Move the schemas and bodies out of `actions.ts` into the two modules** (copy the logic verbatim, replace `updateTag` calls with a returned `tags` array; `authorInput.sameAs` stays a whitespace-separated string in the schema and is split in the core).
- [ ] **Step 4: Rewrite the actions in `actions.ts` as thin wrappers:** call the core, `for (const tag of result.tags) updateTag(tag)`, return `{ ok, message }`. `createPost` and `deleteDraft` keep their `redirect`.
- [ ] **Step 5: Run `pnpm test && pnpm typecheck && pnpm lint`.** Expected: all pass. Open `/admin` locally and save a draft to confirm the editor still works.

### Task 2: Body conversion (HTML and Tiptap)

**Files:**
- Create: `lib/editor/html.ts`, `lib/editor/html.test.ts`

**Interfaces:**
- Consumes: `postExtensions` (`lib/editor/extensions.ts`), `renderPostBody` (`lib/editor/render.ts`).
- Produces: `htmlToBody(html: string): { json: JSONContent; html: string }` (HTML to Tiptap JSON with `generateJSON` from `@tiptap/html/server`, then `renderPostBody`), `bodyToHtml(json: unknown): string` (the same `generateHTML` result `renderPostBody` makes), `applyBodyEdits(html: string, edits: { find: string; replace: string }[]): { ok: true; html: string } | { ok: false; message: string }` (each `find` must occur exactly once in the running result; all-or-nothing).

- [ ] **Step 1: Write failing tests:** round trip of `<h2>…</h2><p>…</p><ul><li>…</li></ul>` is stable (`bodyToHtml(htmlToBody(x).json)` equals `htmlToBody(x).html`); `<p onclick="x">a</p><script>alert(1)</script>` stores no `onclick` or `script`; `<a href="javascript:alert(1)">x</a>` loses the link mark; a `<figure><img src="https://media.getvom.com/a.webp" alt="a"><figcaption>c</figcaption></figure>` survives with alt and caption; `applyBodyEdits` fails on zero matches and on two matches and returns the input unchanged in both, applies two sequential edits when each matches once.
- [ ] **Step 2: Run `pnpm test`.** Expected: FAIL.
- [ ] **Step 3: Implement the three functions.** If `generateJSON` needs a DOM on Node, use the server entry's own parser (no `jsdom` dependency).
- [ ] **Step 4: Run `pnpm test && pnpm typecheck`.** Expected: pass.

### Task 3: Views (database, route, beacon, admin column)

**Files:**
- Create: `supabase/migrations/20261220130617_post_views.sql`, `lib/views/visitor.ts`, `lib/views/visitor.test.ts`, `app/api/views/route.ts`, `components/analytics/ViewCounter.tsx`
- Modify: `lib/supabase/types.ts` (regenerated), `components/blog/PostPage.tsx` (render `<ViewCounter postId />`), `app/(admin)/admin/(panel)/page.tsx` (Views column), `.env.example` (`VIEWS_SECRET`, optional)

**Interfaces:**
- Produces: SQL table `post_views(post_id uuid pk references posts on delete cascade, total bigint not null default 0, seen bytea not null)`, RLS on, `grant select to authenticated` plus policy `private.is_admin()`; function `public.record_view(p_post uuid, p_visitor bytea) returns boolean` (security definer, `set search_path = ''`, execute revoked from public, anon, authenticated, granted to service_role): returns false when the post is not published, creates the row with an 8,192-byte zero filter if missing, `select … for update`, takes three positions from the first six bytes of `p_visitor` (big-endian 16-bit pairs), returns false if all three bits are set, otherwise sets them, adds 1, returns true.
- Produces (`lib/views/visitor.ts`): `visitorHash(ip: string, userAgent: string, secret: string): Buffer` (HMAC-SHA256), `bloomPositions(hash: Buffer): [number, number, number]` (each 0 to 65,535), `isBot(userAgent: string): boolean`, `clientIp(headers: Headers): string | null` (first of `x-forwarded-for`, else `x-real-ip`).
- Produces: `POST /api/views` body `{ id: string }` → 204 on counted or already counted or bot, 400 bad body, 404 unknown or unpublished post; `ViewCounter({ postId }: { postId: string })`.

- [ ] **Step 1: Write failing tests in `visitor.test.ts`:** same inputs give the same hash and positions; a different user agent gives a different hash; positions are integers in range; `isBot` is true for `Googlebot`, `bingbot`, `AhrefsBot`, `HeadlessChrome`, `curl/8`, an empty string, and false for a Safari and a Chrome mobile user agent; `clientIp` takes the first address of `x-forwarded-for: 1.2.3.4, 5.6.7.8`.
- [ ] **Step 2: Run `pnpm test`.** Expected: FAIL.
- [ ] **Step 3: Implement `visitor.ts`.**
- [ ] **Step 4: Write the migration** as specified above. Create the filter with `decode(repeat('00', 8192), 'hex')`; use `get_bit`/`set_bit` on `seen`.
- [ ] **Step 5: Implement the route.** Reject non-JSON and non-uuid ids with 400; skip bots (204); secret is `VIEWS_SECRET`, else `HMAC(SUPABASE_SERVICE_ROLE_KEY, "views")`; call `rpc("record_view")` with a service-role client (`createClient` with `SUPABASE_SERVICE_ROLE_KEY`, no session); a `false` from an unpublished post is distinguished by a prior `select` on `posts` with the public client (404); `export const dynamic` is not used (Next 16): the route reads the request, so it is dynamic by itself.
- [ ] **Step 6: Implement `ViewCounter`** ("use client", renders null): in an effect, return early unless `location.hostname` is `getvom.com` or `www.getvom.com`, or `localStorage["v:" + postId]` is set; otherwise on `requestIdleCallback` (timeout fallback 3 s) `fetch("/api/views", { method: "POST", body, keepalive: true, headers })`, then set the flag. Mount it in `PostPage.tsx` for every post type.
- [ ] **Step 7: Admin column:** extend the list query's select with `post_views(total)` and show it as a "المشاهدات" column (empty `—` when no row), right-aligned numbers via `Intl.NumberFormat("en")`.
- [ ] **Step 8: Apply the migration** through the Supabase MCP (live database; say so in the report), regenerate `lib/supabase/types.ts`, then `pnpm test && pnpm typecheck && pnpm lint`. Verify with SQL: `record_view` twice with the same hash returns true then false and `total` is 1; a different hash returns true and `total` is 2; delete the test row afterwards.

### Task 4: Image upload pipeline

**Files:**
- Create: `lib/media/upload.ts`, `lib/media/upload.test.ts`
- Modify: `package.json` (move `sharp` to `dependencies`)

**Interfaces:**
- Produces: `assertPublicHttpsUrl(url: string): Promise<URL>` (https only; rejects userinfo and non-443 ports; resolves DNS and rejects loopback, private, link-local, CGNAT and unique-local addresses; throws `Error` with an English message), `fetchImage(url: string, { maxBytes = 15 * 1024 * 1024, timeoutMs = 15000 }): Promise<Buffer>` (follows at most 3 redirects, re-checking every hop with `assertPublicHttpsUrl`, rejects non-`image/*` content types and bodies over the cap), `processImage(input: Buffer): Promise<{ data: Buffer; width: number; height: number }>` (EXIF rotate, max width 1600 without enlargement, WebP quality 80, effort 6), `uploadToMedia(data: Buffer, name: string): Promise<{ key: string; publicUrl: string }>` (same key scheme, cache headers and R2 env as `createUploadUrl` in `actions.ts`; throws when R2 env is missing), `isPrivateAddress(ip: string): boolean`.

- [ ] **Step 1: Write failing tests:** `isPrivateAddress` true for `127.0.0.1`, `10.1.2.3`, `172.16.0.1`, `192.168.1.1`, `169.254.169.254`, `100.64.0.1`, `::1`, `fc00::1`, `fe80::1`, `::ffff:127.0.0.1`, false for `8.8.8.8` and `2606:4700:4700::1111`; `assertPublicHttpsUrl` rejects `http://example.com/a.png`, `https://localhost/a.png`, `https://user:pw@example.com/a.png`, `https://example.com:8443/a.png`; `processImage` on a generated 3000×2000 PNG (made with sharp in the test) returns width 1600, height 1067 and WebP bytes (`RIFF…WEBP`), and leaves a 400×300 image at 400×300.
- [ ] **Step 2: Run `pnpm test`.** Expected: FAIL.
- [ ] **Step 3: Implement the module.** Use `node:dns/promises` `lookup(host, { all: true })`; use `fetch` with `redirect: "manual"` and `AbortSignal.timeout`; stream the body and abort at `maxBytes`.
- [ ] **Step 4: Run `pnpm test && pnpm typecheck`.** Expected: pass.

### Task 5: The connector (MCP route, auth, tools, consent page)

**Files:**
- Create: `app/api/mcp/route.ts`, `app/.well-known/oauth-protected-resource/[...path]/route.ts`, `lib/mcp/auth.ts`, `lib/mcp/server.ts`, `lib/mcp/tools/posts.ts`, `lib/mcp/tools/taxonomy.ts`, `lib/mcp/tools/leads.ts`, `lib/mcp/tools/images.ts`, `lib/mcp/tools/views.ts`, `lib/mcp/result.ts`, `lib/mcp/auth.test.ts`, `app/(admin)/admin/(panel)/oauth/consent/page.tsx`, `components/admin/ConsentForm.tsx`
- Modify: `package.json` (`mcp-handler`, `@modelcontextprotocol/sdk`), `components/admin/LoginForm.tsx`, `app/(admin)/admin/login/page.tsx`, `app/(admin)/admin/actions.ts` (`signIn` honours a safe `next`), `next.config.ts` (only if `/.well-known/…` or `/api/mcp` is caught by a rewrite or redirect; keep CSP unchanged), `.claude/settings.local.json` is not touched

**Interfaces:**
- Consumes: Tasks 1, 2, 3, 4 exports.
- Produces (`lib/mcp/auth.ts`): `verifyAdminToken(token: string): Promise<{ supabase: SupabaseClient<Database>; userId: string } | { error: "invalid" | "forbidden" }>` (`createClient` with the token in the `Authorization` header, `auth.getClaims(token)` for the signature and expiry, then a select on `admins` as that user), `safeNext(next: string | null | undefined): string | null` (only a path that starts with the admin base, no scheme, no `//`).
- Produces (`lib/mcp/result.ts`): `ok(data: unknown)` and `fail(message: string)` returning MCP tool results (`isError: true` for fail), and `type ToolContext = { supabase: SupabaseClient<Database>; userId: string; revalidate(tags: string[]): void }` where `revalidate` calls `revalidateTag(tag, "max")` for each tag.
- Produces (`lib/mcp/server.ts`): `registerTools(server: McpServer, context: ToolContext): void`.
- Tool names and fields (all fields snake_case, ids are uuids, `path` is the public path with both slashes): 
  - `list_posts({ type?, lang?, status?, category_id?, q?, limit = 20 (max 100), offset = 0 })` → id, title, path, type, lang, status, published_at, updated_at, views; `get_post({ id?, path? })` → all fields, `body_html`, category ids, author and reviewer ids, `alternate_post_id`, views; `create_post({ type, lang, title, path?, … })` → creates a draft then applies the same fields as `update_post`; `update_post({ id, title?, path?, lang?, seo_title?, seo_description?, excerpt?, cover_image?, cover_alt?, cover_width?, cover_height?, primary_category_id?, category_ids?, author_id?, reviewed_by_id?, alternate_post_id?, published_at?, body_html?, body_edits? })` (omitted fields keep their stored value; `body_html` and `body_edits` are exclusive; always `intent: "save"`); `publish_post({ id })`; `unpublish_post({ id })`; `delete_draft({ id })`.
  - `list_categories()`, `save_category({ id?, name, path, lang, seo_title?, seo_description?, intro? })`, `delete_category({ id })`; `list_authors()`, `save_author({ id?, name, slug, job_title?, credentials?, bio?, same_as? })`, `delete_author({ id })`.
  - `list_leads({ form?, from?, to?, limit = 20 (max 100), offset = 0 })` using `leadsQuery` from `lib/admin/leads.ts`.
  - `upload_image({ url?, base64?, name })` (exactly one of `url` or `base64`; base64 capped at 5 MB decoded) → `{ public_url, width, height, note }` where `note` says to run `pnpm optimize:media --upload` and deploy for smaller sizes.
  - `top_posts_by_views({ limit = 10 (max 50), type?, lang? })`.
  - Annotations: list/get/top tools `readOnlyHint: true`; delete tools `destructiveHint: true`; publish and unpublish `destructiveHint: false, idempotentHint: true`.
- The route answers 401 with `WWW-Authenticate: Bearer resource_metadata="https://getvom.com/.well-known/oauth-protected-resource/api/mcp"` for a missing or invalid token and 403 for a non-admin. The metadata route returns `{ resource: "https://getvom.com/api/mcp", authorization_servers: ["<NEXT_PUBLIC_SUPABASE_URL>/auth/v1"], bearer_methods_supported: ["header"] }`.
- Consent page (`/<admin>/oauth/consent?authorization_id=…`): `requireAdmin()` (a signed-out visitor goes to the login with `next` set to this address), loads the authorization with `supabase.auth.oauth.getAuthorizationDetails(id)`, shows the client name and the access it grants (manage posts, categories, authors, images; read leads), with Approve and Deny buttons calling `approveAuthorization` and `denyAuthorization`, then redirects to the returned URL.

- [ ] **Step 1: Write failing tests in `auth.test.ts`:** `safeNext("/admin/oauth/consent?authorization_id=abc")` returns it; `safeNext("https://evil.com")`, `safeNext("//evil.com")`, `safeNext("/other/")`, `safeNext("")` return null.
- [ ] **Step 2: Run `pnpm test`.** Expected: FAIL.
- [ ] **Step 3: Install and read the installed packages' types before writing the handler** (`pnpm add mcp-handler @modelcontextprotocol/sdk`); check which SDK major `mcp-handler` pins and whether zod 4 schemas are accepted for `inputSchema`; adapt tool registration to the installed API.
- [ ] **Step 4: Implement `auth.ts`, `result.ts`, `server.ts` and the five tool files** per the interface block. Posts tools call the Task 1 cores and Task 2 conversions; `get_post` reads `content_json` through `bodyToHtml`; `update_post` first reads the stored row and merges omitted fields into a full `PostInput` before calling `savePostCore` (so the published-path rule is enforced there).
- [ ] **Step 5: Implement `app/api/mcp/route.ts`** (`createMcpHandler` with `basePath: "/api"`, `maxDuration` via the route segment's `export const maxDuration = 60`, GET, POST and DELETE exported, bearer check before the handler runs, `ToolContext` built per request).
- [ ] **Step 6: Implement the metadata route, the consent page and form, and the login `next` support** (`signIn` redirects to `safeNext(form.get("next")) ?? adminHref()`; `LoginForm` forwards a hidden `next` from the login page's search params).
- [ ] **Step 7: Run `pnpm test && pnpm typecheck && pnpm lint && pnpm build`.** Expected: pass; `/api/mcp` and `/api/views` appear as dynamic routes.
- [ ] **Step 8: Exercise the route locally without a token and with the MCP inspector or curl:** no token → 401 with the header; `tools/list` with a valid admin session token lists the 22 tools. Record what could not be verified without the dashboard settings (the full OAuth round trip).

### Task 6: Documentation and hand-over

**Files:**
- Modify: `docs/architecture.md` (new section: connector and views, env vars, dashboard settings), `.env.example` (`VIEWS_SECRET` optional), `docs/README.md` if it indexes specs
- Create: auto-memory note in `/Users/abdulrahmanfani/.claude/projects/-Users-abdulrahmanfani-Projects-vom-website/memory/` (`project-blog-mcp-and-views.md` plus a `MEMORY.md` line)

- [ ] **Step 1: Document** the endpoint, tool list, auth flow, the Bloom filter numbers and how to enlarge it, and the manifest reminder after image uploads.
- [ ] **Step 2: Write the owner checklist** in the final report: Supabase dashboard (Authentication → OAuth Server: enable, enable dynamic registration, authorization path `/<admin>/oauth/consent` on `https://getvom.com`), Vercel env (nothing required; `VIEWS_SECRET` optional), claude.ai (Settings → Connectors → Add custom connector → `https://getvom.com/api/mcp`), then a first test (list posts).
- [ ] **Step 3: Run the full set** (`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`), `graphify update .`, and report what ran and what each printed.
