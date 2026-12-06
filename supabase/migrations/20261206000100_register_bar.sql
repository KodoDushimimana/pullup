-- one bar per owner for the pilot
create unique index bars_one_per_owner on public.bars(owner_id);

-- registers a bar and its private verification details in one step
create or replace function public.register_bar(
  p_name text, p_area text, p_address text, p_contact_phone text, p_whatsapp text,
  p_maps_url text, p_description text, p_usual_hours text,
  p_owner_phone text, p_business_address text, p_tin text
) returns uuid language plpgsql security definer set search_path = public as $$
declare new_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if exists (select 1 from public.bars where owner_id = auth.uid()) then
    raise exception 'You already registered a bar';
  end if;
  insert into public.bars (owner_id, name, area, address, contact_phone, whatsapp, maps_url, description, usual_hours)
  values (auth.uid(), trim(p_name), p_area, trim(p_address), nullif(p_contact_phone, ''), nullif(p_whatsapp, ''),
          nullif(p_maps_url, ''), nullif(trim(p_description), ''), nullif(trim(p_usual_hours), ''))
  returning id into new_id;
  insert into public.bar_verifications (bar_id, owner_phone, business_address, tin)
  values (new_id, p_owner_phone, trim(p_business_address), p_tin);
  return new_id;
end $$;
revoke execute on function public.register_bar(text, text, text, text, text, text, text, text, text, text, text) from anon;

-- admin list of bars with their private details
create or replace function public.admin_bars()
returns table (
  id uuid, name text, area text, address text, status public.bar_status, review_note text, created_at timestamptz,
  owner_name text, owner_email text, owner_phone text, business_address text, tin text, tin_other_bars bigint
) language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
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
revoke execute on function public.admin_bars() from anon;

-- admin list of reported comments
create or replace function public.admin_reported_comments()
returns table (comment_id uuid, body text, hidden boolean, author_name text, post_id uuid, post_title text, bar_name text, reports bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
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
revoke execute on function public.admin_reported_comments() from anon;
