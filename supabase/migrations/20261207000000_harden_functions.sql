-- Tighten function access (Supabase Security Advisor warnings).
-- Helper functions used inside access rules move to a "private" schema that
-- the public API cannot call. Trigger functions can't be called by anyone.
-- The real actions stay callable by signed-in users only, and each still
-- checks inside who is calling.

create schema if not exists private;
grant usage on schema private to anon, authenticated, service_role;

-- helpers used by row-level security rules (rules keep working: they point at the function itself)
alter function public.is_admin() set schema private;
alter function public.owns_bar(uuid) set schema private;
alter function public.bar_is_approved(uuid) set schema private;
alter function public.post_bar(uuid) set schema private;

-- trigger functions: run automatically, never called directly
alter function public.handle_new_user() set schema private;
alter function public.flatten_reply() set schema private;
alter function public.touch_open_updated_at() set schema private;
revoke execute on function private.handle_new_user() from public, anon, authenticated;
revoke execute on function private.flatten_reply() from public, anon, authenticated;
revoke execute on function private.touch_open_updated_at() from public, anon, authenticated;

-- not used by the app (admin_bars already shows TIN matches)
drop function if exists public.admin_tin_matches(uuid);

-- actions: point them at the private helpers
create or replace function public.set_comment_hidden(c uuid, h boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from public.comments cm join public.posts p on p.id = cm.post_id
    join public.bars b on b.id = p.bar_id
    where cm.id = c and (b.owner_id = auth.uid() or private.is_admin())
  ) then raise exception 'Not allowed'; end if;
  update public.comments set hidden = h where id = c;
end $$;

create or replace function public.bar_stats(b uuid)
returns table(views bigint, directions bigint, contacts bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (private.owns_bar(b) or private.is_admin()) then raise exception 'Not allowed'; end if;
  return query
    select count(*) filter (where kind = 'view'),
           count(*) filter (where kind = 'directions'),
           count(*) filter (where kind in ('call', 'whatsapp'))
    from public.bar_events where bar_id = b and created_at >= public.bar_day_start();
end $$;

create or replace function public.admin_set_bar_status(b uuid, s public.bar_status, note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'Not allowed'; end if;
  update public.bars set status = s, review_note = note where id = b;
end $$;

create or replace function public.admin_bars()
returns table (
  id uuid, name text, area text, address text, status public.bar_status, review_note text, created_at timestamptz,
  owner_name text, owner_email text, owner_phone text, business_address text, tin text, tin_other_bars bigint
) language plpgsql stable security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'Not allowed'; end if;
  return query
    select b.id, b.name, b.area, b.address, b.status, b.review_note, b.created_at,
           p.display_name, u.email::text, v.owner_phone, v.business_address, v.tin,
           (select count(*) from public.bar_verifications v2 where v2.tin = v.tin and v2.bar_id <> b.id)
    from public.bars b
    join public.profiles p on p.id = b.owner_id
    join auth.users u on u.id = b.owner_id
    left join public.bar_verifications v on v.bar_id = b.id
    order by (b.status = 'pending') desc, b.created_at desc;
end $$;

create or replace function public.admin_reported_comments()
returns table (comment_id uuid, body text, hidden boolean, author_name text, post_id uuid, post_title text, bar_name text, reports bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'Not allowed'; end if;
  return query
    select c.id, c.body, c.hidden, pr.display_name, po.id, po.title, b.name, count(r.id)
    from public.comment_reports r
    join public.comments c on c.id = r.comment_id
    join public.profiles pr on pr.id = c.author_id
    join public.posts po on po.id = c.post_id
    join public.bars b on b.id = po.bar_id
    group by c.id, pr.display_name, po.id, b.name
    order by count(r.id) desc;
end $$;

-- signed-in users only (logged-out visitors can't call these at all)
revoke execute on function public.register_bar(text, text, text, text, text, text, text, text, text, text, text) from public, anon;
revoke execute on function public.set_comment_hidden(uuid, boolean) from public, anon;
revoke execute on function public.bar_stats(uuid) from public, anon;
revoke execute on function public.admin_set_bar_status(uuid, public.bar_status, text) from public, anon;
revoke execute on function public.admin_bars() from public, anon;
revoke execute on function public.admin_reported_comments() from public, anon;
grant execute on function public.register_bar(text, text, text, text, text, text, text, text, text, text, text) to authenticated;
grant execute on function public.set_comment_hidden(uuid, boolean) to authenticated;
grant execute on function public.bar_stats(uuid) to authenticated;
grant execute on function public.admin_set_bar_status(uuid, public.bar_status, text) to authenticated;
grant execute on function public.admin_bars() to authenticated;
grant execute on function public.admin_reported_comments() to authenticated;
