-- Article views: one lifetime total per post, with no growth.
--
-- Each post has a fixed-size Bloom filter of the visitors already counted:
-- 65,536 bits (8,192 bytes), three bits per visitor. A visitor is a keyed hash
-- of their address and browser computed by the site (lib/views/visitor.ts); the
-- raw address never reaches the database. About 1.9 MB for 230 posts, and it
-- never grows. It undercounts slightly on very popular posts (about 1% at 5,000
-- distinct visitors on one post, about 20% at 20,000); enlarge the filter then.

create table public.post_views (
  post_id uuid primary key references public.posts (id) on delete cascade,
  total bigint not null default 0,
  seen bytea not null default decode(repeat('00', 8192), 'hex')
);

alter table public.post_views enable row level security;
revoke all on public.post_views from anon, authenticated;
-- The filter itself stays private: admins read the totals only.
grant select (post_id, total) on public.post_views to authenticated;
create policy "Admins read view totals" on public.post_views
  for select to authenticated using ((select private.is_admin()));

-- Counts one view. Returns 0 when the post is unknown or not published, 1 when
-- the visitor is new (counted), 2 when they were already counted. Only the
-- site's server (the service role) may call it.
create function public.record_view(p_post uuid, p_visitor bytea)
returns smallint
language plpgsql
security definer
set search_path = ''
as $$
declare
  filter bytea;
  a int;
  b int;
  c int;
begin
  if p_visitor is null or length(p_visitor) < 6 then
    raise exception 'visitor hash too short';
  end if;
  if not exists (select 1 from public.posts where id = p_post and status = 'published') then
    return 0;
  end if;

  insert into public.post_views (post_id) values (p_post) on conflict do nothing;
  select seen into filter from public.post_views where post_id = p_post for update;

  -- The same three big-endian 16-bit numbers as bloomPositions() in lib/views/visitor.ts.
  a := get_byte(p_visitor, 0) * 256 + get_byte(p_visitor, 1);
  b := get_byte(p_visitor, 2) * 256 + get_byte(p_visitor, 3);
  c := get_byte(p_visitor, 4) * 256 + get_byte(p_visitor, 5);

  if get_bit(filter, a) = 1 and get_bit(filter, b) = 1 and get_bit(filter, c) = 1 then
    return 2;
  end if;

  update public.post_views
    set seen = set_bit(set_bit(set_bit(filter, a, 1), b, 1), c, 1),
        total = total + 1
    where post_id = p_post;
  return 1;
end;
$$;

revoke all on function public.record_view(uuid, bytea) from public, anon, authenticated;
grant execute on function public.record_view(uuid, bytea) to service_role;
