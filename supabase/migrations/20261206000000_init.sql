-- PullUp: initial schema
-- Kampala first. Posts expire at the next 6 AM East Africa Time.

create extension if not exists pgcrypto;

-- ---------- helpers ----------
create or replace function public.next_6am_eat(ts timestamptz default now())
returns timestamptz language sql stable as $$
  select case
    when (ts at time zone 'Africa/Kampala') < date_trunc('day', ts at time zone 'Africa/Kampala') + interval '6 hours'
      then (date_trunc('day', ts at time zone 'Africa/Kampala') + interval '6 hours') at time zone 'Africa/Kampala'
    else (date_trunc('day', ts at time zone 'Africa/Kampala') + interval '30 hours') at time zone 'Africa/Kampala'
  end
$$;

-- the start of the current "bar day" (the last 6 AM in Kampala)
create or replace function public.bar_day_start(ts timestamptz default now())
returns timestamptz language sql stable as $$
  select public.next_6am_eat(ts) - interval '1 day'
$$;

-- ---------- profiles ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (display_name is null or char_length(trim(display_name)) between 2 and 40),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare n text := coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name');
begin
  if n is not null and char_length(trim(n)) not between 2 and 40 then n := null; end if;
  insert into public.profiles (id, display_name) values (new.id, nullif(trim(n), ''));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- bars ----------
create type public.bar_status as enum ('pending', 'approved', 'rejected', 'suspended');

create table public.bars (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 60),
  city text not null default 'Kampala',
  area text not null check (char_length(area) between 2 and 40),
  address text not null check (char_length(address) between 5 and 160),
  contact_phone text,
  whatsapp text,
  maps_url text check (maps_url is null or maps_url ~* '^https://'),
  description text check (description is null or char_length(description) <= 300),
  usual_hours text check (usual_hours is null or char_length(usual_hours) <= 200),
  photo_path text,
  status public.bar_status not null default 'pending',
  review_note text,
  is_open boolean not null default false,
  open_updated_at timestamptz,
  created_at timestamptz not null default now()
);
create index bars_owner_idx on public.bars(owner_id);
create index bars_city_status_idx on public.bars(city, status);

-- private verification details: only the owner and admins can read them
create table public.bar_verifications (
  bar_id uuid primary key references public.bars(id) on delete cascade,
  owner_phone text not null check (owner_phone ~ '^\+256[0-9]{9}$'),
  business_address text not null check (char_length(business_address) between 5 and 200),
  tin text not null check (tin ~ '^[0-9]{10}$'),
  created_at timestamptz not null default now()
);
create index bar_verifications_tin_idx on public.bar_verifications(tin);

create or replace function public.touch_open_updated_at()
returns trigger language plpgsql as $$
begin
  if new.is_open is distinct from old.is_open then
    new.open_updated_at := now();
  end if;
  return new;
end $$;
create trigger bars_touch_open before update on public.bars
  for each row execute function public.touch_open_updated_at();

create or replace function public.owns_bar(b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.bars where id = b and owner_id = auth.uid())
$$;

create or replace function public.bar_is_approved(b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.bars where id = b and status = 'approved')
$$;

-- ---------- posts ----------
create type public.post_kind as enum ('happy_hour', 'event', 'deal');

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  bar_id uuid not null references public.bars(id) on delete cascade,
  kind public.post_kind not null,
  title text not null check (char_length(trim(title)) between 2 and 80),
  details text check (details is null or char_length(details) <= 300),
  start_time time,
  end_time time,
  flyer_path text,
  expires_at timestamptz not null default public.next_6am_eat(),
  created_at timestamptz not null default now()
);
create index posts_bar_expires_idx on public.posts(bar_id, expires_at desc);

-- ---------- comments ----------
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 500),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index comments_post_idx on public.comments(post_id, created_at);

-- replies are one level deep: a reply to a reply joins the same thread
create or replace function public.flatten_reply()
returns trigger language plpgsql security definer set search_path = public as $$
declare p record;
begin
  if new.parent_id is not null then
    select post_id, parent_id into p from public.comments where id = new.parent_id;
    if not found or p.post_id <> new.post_id then raise exception 'Reply must be on the same post'; end if;
    if p.parent_id is not null then new.parent_id := p.parent_id; end if;
  end if;
  return new;
end $$;
create trigger comments_flatten before insert on public.comments
  for each row execute function public.flatten_reply();

create table public.comment_reports (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.comments(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text check (reason is null or char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  unique (comment_id, reporter_id)
);

-- ---------- simple stats ----------
create table public.bar_events (
  id bigint generated always as identity primary key,
  bar_id uuid not null references public.bars(id) on delete cascade,
  kind text not null check (kind in ('view', 'directions', 'call', 'whatsapp')),
  created_at timestamptz not null default now()
);
create index bar_events_bar_idx on public.bar_events(bar_id, created_at);

-- ---------- row level security ----------
alter table public.profiles enable row level security;
alter table public.bars enable row level security;
alter table public.bar_verifications enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.comment_reports enable row level security;
alter table public.bar_events enable row level security;

-- profiles: names are public; you can only change your own name
create policy "profiles readable" on public.profiles for select using (true);
create policy "update own profile" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (display_name) on public.profiles to authenticated;

-- bars
create policy "approved bars are public" on public.bars for select
  using (status = 'approved' or owner_id = auth.uid() or public.is_admin());
create policy "owners register bars" on public.bars for insert to authenticated
  with check (owner_id = auth.uid() and status = 'pending');
create policy "owners edit their bars" on public.bars for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
revoke insert, update, delete on public.bars from anon, authenticated;
grant insert (owner_id, name, area, address, contact_phone, whatsapp, maps_url, description, usual_hours, photo_path)
  on public.bars to authenticated;
grant update (name, area, address, contact_phone, whatsapp, maps_url, description, usual_hours, photo_path, is_open)
  on public.bars to authenticated;

-- verification details
create policy "owner or admin reads verification" on public.bar_verifications for select
  using (public.owns_bar(bar_id) or public.is_admin());
create policy "owner adds verification" on public.bar_verifications for insert to authenticated
  with check (public.owns_bar(bar_id));
revoke update, delete on public.bar_verifications from anon, authenticated;

-- posts: live posts of approved bars are public; owners manage their own
create policy "live posts are public" on public.posts for select
  using ((expires_at > now() and public.bar_is_approved(bar_id)) or public.owns_bar(bar_id) or public.is_admin());
create policy "owners create posts" on public.posts for insert to authenticated
  with check (public.owns_bar(bar_id) and public.bar_is_approved(bar_id));
create policy "owners edit posts" on public.posts for update to authenticated
  using (public.owns_bar(bar_id)) with check (public.owns_bar(bar_id));
create policy "owners delete posts" on public.posts for delete to authenticated
  using (public.owns_bar(bar_id));

-- comments
create or replace function public.post_bar(p uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select bar_id from public.posts where id = p
$$;

create policy "comments on visible posts" on public.comments for select
  using (
    exists (select 1 from public.posts where posts.id = comments.post_id)
    and (not hidden or author_id = auth.uid() or public.owns_bar(public.post_bar(post_id)) or public.is_admin())
  );
create policy "signed-in users with a name comment" on public.comments for insert to authenticated
  with check (
    author_id = auth.uid()
    and exists (select 1 from public.profiles where id = auth.uid() and display_name is not null)
    and exists (select 1 from public.posts where posts.id = comments.post_id and posts.expires_at > now())
  );
create policy "authors delete own comments" on public.comments for delete to authenticated
  using (author_id = auth.uid());
revoke update on public.comments from anon, authenticated;

-- bar owners (or admins) can hide or show comments on their posts
create or replace function public.set_comment_hidden(c uuid, h boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from public.comments cm join public.posts p on p.id = cm.post_id
    join public.bars b on b.id = p.bar_id
    where cm.id = c and (b.owner_id = auth.uid() or public.is_admin())
  ) then raise exception 'Not allowed'; end if;
  update public.comments set hidden = h where id = c;
end $$;

-- reports
create policy "report comments" on public.comment_reports for insert to authenticated
  with check (reporter_id = auth.uid());
create policy "admins read reports" on public.comment_reports for select using (public.is_admin());

-- stats: anyone can log a view or tap on an approved bar; owners read counts through bar_stats
create policy "log events" on public.bar_events for insert to anon, authenticated
  with check (public.bar_is_approved(bar_id));
revoke select, update, delete on public.bar_events from anon, authenticated;

create or replace function public.bar_stats(b uuid)
returns table(views bigint, directions bigint, contacts bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.owns_bar(b) or public.is_admin()) then raise exception 'Not allowed'; end if;
  return query
    select count(*) filter (where kind = 'view'),
           count(*) filter (where kind = 'directions'),
           count(*) filter (where kind in ('call', 'whatsapp'))
    from public.bar_events where bar_id = b and created_at >= public.bar_day_start();
end $$;

-- admin review of bar registrations
create or replace function public.admin_set_bar_status(b uuid, s public.bar_status, note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  update public.bars set status = s, review_note = note where id = b;
end $$;

-- how many other bars use the same TIN (helps spot fraud)
create or replace function public.admin_tin_matches(b uuid)
returns bigint language plpgsql stable security definer set search_path = public as $$
declare t text;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  select tin into t from public.bar_verifications where bar_id = b;
  return (select count(*) from public.bar_verifications where tin = t and bar_id <> b);
end $$;

revoke execute on function public.set_comment_hidden(uuid, boolean) from anon;
revoke execute on function public.bar_stats(uuid) from anon;
revoke execute on function public.admin_set_bar_status(uuid, public.bar_status, text) from anon;
revoke execute on function public.admin_tin_matches(uuid) from anon;

-- ---------- storage: flyers and bar photos ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- files live under <bar_id>/...; only that bar's owner can upload or delete
create policy "owners upload media" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.owns_bar(((storage.foldername(name))[1])::uuid));
create policy "owners delete media" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.owns_bar(((storage.foldername(name))[1])::uuid));
