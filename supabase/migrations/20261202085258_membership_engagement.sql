-- Public profiles contain only fields members choose to share.
create table public.member_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z][a-z0-9_]{2,23}$'),
  display_name text not null check (char_length(trim(display_name)) between 2 and 48),
  avatar_path text check (avatar_path is null or avatar_path ~ ('^' || id::text || '/avatar\.(jpg|png|webp)$')),
  created_at timestamptz not null default now()
);

create table public.member_moderators (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create function public.can_moderate_community()
returns boolean language sql stable security definer set search_path = ''
as $$
  select auth.uid() is not null and (
    exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin')
    or exists (select 1 from public.member_moderators where user_id = auth.uid())
  )
$$;
revoke all on function public.can_moderate_community() from public, anon;
grant execute on function public.can_moderate_community() to authenticated;

create table public.member_collections (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  created_at timestamptz not null default now(),
  unique (member_id, name),
  unique (id, member_id)
);
create table public.member_saved_products (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  collection_id uuid,
  created_at timestamptz not null default now(),
  foreign key (collection_id, member_id) references public.member_collections(id, member_id) on delete cascade,
  unique nulls not distinct (member_id, product_id, collection_id)
);
create index member_saved_collection_idx on public.member_saved_products(collection_id, member_id);

create table public.product_comments (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  parent_id uuid,
  author_id uuid default auth.uid() references public.member_profiles(id) on delete set null,
  body text not null check (char_length(trim(body)) between 2 and 1600),
  status text not null default 'visible' check (status in ('visible','deleted','hidden')),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  unique (id, product_id),
  foreign key (parent_id, product_id) references public.product_comments(id, product_id) on delete cascade
);
create index product_comments_feed_idx on public.product_comments(product_id, created_at desc, id desc);
create index product_comments_parent_idx on public.product_comments(parent_id, product_id);
create index product_comments_author_idx on public.product_comments(author_id, created_at desc);

create table public.comment_reactions (
  comment_id uuid references public.product_comments(id) on delete cascade,
  member_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reaction text not null check (reaction in ('like','love','laugh','wow','want','pass')),
  created_at timestamptz not null default now(),
  primary key (comment_id, member_id)
);
create index comment_reactions_member_idx on public.comment_reactions(member_id, created_at desc);

create table public.comment_reports (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.product_comments(id) on delete cascade,
  reporter_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reason text not null check (reason in ('spam','harassment','misleading','other')),
  status text not null default 'open' check (status in ('open','dismissed','resolved')),
  created_at timestamptz not null default now(),
  unique (comment_id, reporter_id)
);
create index comment_reports_queue_idx on public.comment_reports(status, created_at);

create table public.deal_submissions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 3 and 120),
  url text not null check (char_length(url) <= 1000 and url ~ '^https://[^/?#@]+([/?#]|$)' and url !~ '[[:space:]]'),
  note text not null default '' check (char_length(note) <= 1000),
  status text not null default 'pending' check (status in ('pending','approved','declined')),
  created_at timestamptz not null default now()
);
create index deal_submissions_queue_idx on public.deal_submissions(status, created_at);
create index deal_submissions_member_idx on public.deal_submissions(member_id, created_at desc);

create table public.product_member_reactions (
  product_id uuid references public.products(id) on delete cascade,
  member_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reaction text not null check (reaction in ('love','want','pass')),
  created_at timestamptz not null default now(),
  primary key(product_id,member_id)
);

-- Enable RLS before granting access. Service-role access follows existing repository practice.
do $$
declare tbl text;
begin
  foreach tbl in array array['member_profiles','member_moderators','member_collections',
    'member_saved_products','product_comments','comment_reactions','comment_reports',
    'deal_submissions','product_member_reactions']
  loop
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', tbl);
    execute format('alter table public.%I enable row level security', tbl);
    execute format('grant all on public.%I to service_role', tbl);
  end loop;
end $$;

grant select on public.member_profiles, public.product_comments to anon, authenticated;
grant insert (id,username,display_name,avatar_path), update (username,display_name,avatar_path)
  on public.member_profiles to authenticated;
grant select, delete on public.member_collections, public.member_saved_products,
  public.comment_reactions, public.product_member_reactions to authenticated;
grant insert (name), update (name) on public.member_collections to authenticated;
grant insert (product_id, collection_id) on public.member_saved_products to authenticated;
grant insert (product_id,parent_id,body), update (body) on public.product_comments to authenticated;
grant insert (comment_id,reaction), update (reaction) on public.comment_reactions to authenticated;
grant insert (product_id,reaction), update (reaction) on public.product_member_reactions to authenticated;
grant select on public.comment_reports,public.deal_submissions to authenticated;
grant insert (comment_id,reason) on public.comment_reports to authenticated;
grant insert (title,url,note) on public.deal_submissions to authenticated;

create policy profiles_read on public.member_profiles for select using (true);
create policy profiles_create on public.member_profiles for insert to authenticated with check (id = (select auth.uid()));
create policy profiles_edit on public.member_profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy collections_owner on public.member_collections for all to authenticated using (member_id = (select auth.uid())) with check (member_id = (select auth.uid()));
create policy saved_owner on public.member_saved_products for all to authenticated using (member_id = (select auth.uid())) with check (
  member_id = (select auth.uid()) and exists (select 1 from public.products p where p.id = product_id and p.is_published)
);
create policy comments_public on public.product_comments for select using (
  status in ('visible','deleted') and exists (select 1 from public.products p where p.id=product_id and p.is_published)
);
create policy comments_staff_read on public.product_comments for select to authenticated using ((select public.can_moderate_community()));
create policy comments_create on public.product_comments for insert to authenticated with check (
  author_id = (select auth.uid()) and status='visible'
  and exists (select 1 from public.products p where p.id=product_id and p.is_published)
);
create policy comments_edit on public.product_comments for update to authenticated using (
  author_id = (select auth.uid()) and status='visible'
) with check (
  author_id = (select auth.uid()) and status='visible'
  and exists (select 1 from public.products p where p.id=product_id and p.is_published)
);
create policy comment_reactions_owner on public.comment_reactions for all to authenticated
  using (member_id=(select auth.uid())) with check (
    member_id=(select auth.uid()) and exists (select 1 from public.product_comments c where c.id=comment_id and c.status='visible')
  );
create policy product_reactions_owner on public.product_member_reactions for all to authenticated
  using (member_id=(select auth.uid())) with check (
    member_id=(select auth.uid()) and exists (select 1 from public.products p where p.id=product_id and p.is_published)
  );
create policy reports_read on public.comment_reports for select to authenticated
  using (reporter_id=(select auth.uid()) or (select public.can_moderate_community()));
create policy reports_create on public.comment_reports for insert to authenticated with check (
  reporter_id=(select auth.uid()) and exists (
    select 1 from public.product_comments c where c.id=comment_id and c.status='visible' and c.author_id is distinct from auth.uid()
  )
);
create policy submissions_read on public.deal_submissions for select to authenticated
  using (member_id=(select auth.uid()) or (select public.can_moderate_community()));
create policy submissions_create on public.deal_submissions for insert to authenticated with check (member_id=(select auth.uid()));

create schema if not exists community_private;
revoke all on schema community_private from public, anon, authenticated;
create table community_private.rate_buckets (
  actor uuid references auth.users(id) on delete cascade,
  action text not null,
  bucket timestamptz not null,
  attempts integer not null,
  primary key(actor,action,bucket)
);
-- Serializes action bursts per account; the rolling window also spans bucket boundaries.
create function community_private.throttle(action_name text, allowance integer, window_size interval)
returns void language plpgsql security definer set search_path=''
as $$
declare actor_id uuid := auth.uid(); window_start timestamptz;
begin
  if actor_id is null then raise exception 'Sign in required' using errcode='42501'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor_id::text || ':' || action_name,0));
  window_start := pg_catalog.date_trunc('minute',pg_catalog.clock_timestamp());
  delete from community_private.rate_buckets where actor=actor_id and action=action_name and bucket < window_start - interval '1 day';
  if (select coalesce(sum(attempts),0) from community_private.rate_buckets
      where actor=actor_id and action=action_name and bucket >= window_start - window_size) >= allowance
  then raise exception 'Too many requests. Try again later.' using errcode='P0001'; end if;
  insert into community_private.rate_buckets values(actor_id,action_name,window_start,1)
  on conflict(actor,action,bucket) do update set attempts=community_private.rate_buckets.attempts+1;
end $$;
create function community_private.limit_member_write()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  perform community_private.throttle(tg_table_name,tg_argv[0]::integer,tg_argv[1]::interval);
  return new;
end $$;
create trigger comment_rate before insert or update of body on public.product_comments
  for each row execute function community_private.limit_member_write('8','10 minutes');
create trigger report_rate before insert on public.comment_reports
  for each row execute function community_private.limit_member_write('5','1 hour');
create trigger submission_rate before insert on public.deal_submissions
  for each row execute function community_private.limit_member_write('3','24 hours');
create trigger profile_rate before insert or update on public.member_profiles
  for each row execute function community_private.limit_member_write('12','1 hour');
create trigger comment_reaction_rate before insert or update on public.comment_reactions
  for each row execute function community_private.limit_member_write('60','10 minutes');
create trigger product_reaction_rate before insert or update on public.product_member_reactions
  for each row execute function community_private.limit_member_write('60','10 minutes');
create trigger save_rate before insert on public.member_saved_products
  for each row execute function community_private.limit_member_write('120','1 hour');
create trigger collection_rate before insert on public.member_collections
  for each row execute function community_private.limit_member_write('20','1 hour');

create function community_private.validate_comment()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  if tg_op='INSERT' and new.parent_id is not null and not exists (
    select 1 from public.product_comments where id=new.parent_id and product_id=new.product_id and status='visible'
  ) then raise exception 'Reply target is unavailable'; end if;
  if tg_op='UPDATE' and new.body is distinct from old.body then new.edited_at=now(); end if;
  return new;
end $$;
create trigger validate_comment before insert or update on public.product_comments
  for each row execute function community_private.validate_comment();

create function public.delete_member_comment(comment_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
begin
  update public.product_comments set status='deleted', body='Comment removed.', author_id=null
  where id=comment_id and author_id=auth.uid() and status='visible';
  if not found then raise exception 'Comment is unavailable' using errcode='42501'; end if;
end $$;
revoke all on function public.delete_member_comment(uuid) from public,anon;
grant execute on function public.delete_member_comment(uuid) to authenticated;

create function public.moderate_community(target_kind text, target_id uuid, decision text)
returns void language plpgsql security definer set search_path=''
as $$
begin
  if not public.can_moderate_community() then raise exception 'Moderator access required' using errcode='42501'; end if;
  if target_kind='comment' and decision in ('hidden','visible') then
    update public.product_comments set status=decision where id=target_id and status<>'deleted';
  elsif target_kind='report' and decision in ('resolved','dismissed') then
    update public.comment_reports set status=decision where id=target_id and status='open';
  elsif target_kind='submission' and decision in ('approved','declined') then
    update public.deal_submissions set status=decision where id=target_id and status='pending';
  else raise exception 'Invalid moderation action';
  end if;
  if not found then raise exception 'Item is unavailable'; end if;
end $$;
revoke all on function public.moderate_community(text,uuid,text) from public,anon;
grant execute on function public.moderate_community(text,uuid,text) to authenticated;

create function public.community_reaction_counts(p_product_id uuid)
returns table (comment_id uuid, reaction text, total integer)
language sql stable security definer set search_path=''
as $$
  select c.id,r.reaction,count(*)::integer from public.comment_reactions r
    join public.product_comments c on r.comment_id=c.id and c.status='visible'
    join public.products p on p.id=c.product_id and p.is_published
    where p.id=p_product_id group by c.id,r.reaction
  union all
  select null,r.reaction,count(*)::integer from public.product_member_reactions r
    join public.products p on p.id=r.product_id and p.is_published
    where p.id=p_product_id group by r.reaction
$$;
revoke all on function public.community_reaction_counts(uuid) from public;
grant execute on function public.community_reaction_counts(uuid) to anon,authenticated;

create function public.community_comment_counts(p_product_ids uuid[])
returns table (product_id uuid, total integer)
language sql stable set search_path=''
as $$
  select c.product_id,count(*)::integer from public.product_comments c
  where cardinality(p_product_ids)<=100 and c.product_id=any(p_product_ids) and c.status='visible' group by c.product_id
$$;
revoke all on function public.community_comment_counts(uuid[]) from public;
grant execute on function public.community_comment_counts(uuid[]) to anon,authenticated;

-- Reserve member vote keys even when an older Worker is still using the guest RPCs.
alter function public.cast_product_vote(uuid,text,text) rename to cast_legacy_product_vote;
revoke all on function public.cast_legacy_product_vote(uuid,text,text) from public,anon,authenticated,service_role;
create function public.cast_product_vote(p_product_id uuid,p_voter_key text,p_vote_type text)
returns table(thumbs_up integer,thumbs_down integer,user_vote text)
language plpgsql security definer set search_path=''
as $$
begin
  if p_voter_key like 'member:%' and p_voter_key is distinct from 'member:'||auth.uid() then
    raise exception 'Invalid member vote key' using errcode='42501';
  end if;
  return query select * from public.cast_legacy_product_vote(p_product_id,p_voter_key,p_vote_type);
end $$;
revoke all on function public.cast_product_vote(uuid,text,text) from public,anon,authenticated;
grant execute on function public.cast_product_vote(uuid,text,text) to service_role;

create or replace function public.get_voter_votes(p_voter_key text)
returns table(product_id uuid,vote_type text)
language sql stable set search_path=''
as $$
  select pv.product_id,pv.vote_type from public.product_votes pv
  join public.products p on p.id=pv.product_id and p.is_published
  where pv.voter_key=p_voter_key and length(trim(p_voter_key))>=8 and p_voter_key not like 'member:%'
$$;

create function public.cast_member_product_vote(p_product_id uuid,p_vote_type text)
returns table(thumbs_up integer,thumbs_down integer,user_vote text)
language plpgsql security definer set search_path=''
as $$
begin
  perform community_private.throttle('member_vote',60,interval '10 minutes');
  return query select * from public.cast_recorded_product_vote(p_product_id,'member:'||auth.uid(),p_vote_type);
end $$;
create function public.member_vote_history()
returns table (product_id uuid,vote_type text,created_at timestamptz)
language sql stable security definer set search_path=''
as $$
  select v.product_id,v.vote_type,v.created_at from public.product_votes v
  join public.products p on p.id=v.product_id and p.is_published
  where v.voter_key='member:'||auth.uid() order by v.created_at desc limit 100
$$;
revoke all on function public.cast_member_product_vote(uuid,text),public.member_vote_history() from public,anon;
grant execute on function public.cast_member_product_vote(uuid,text),public.member_vote_history() to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('member-avatars','member-avatars',true,2000000,array['image/jpeg','image/png','image/webp']);
create policy avatar_owner_upload on storage.objects for insert to authenticated with check (
  bucket_id='member-avatars' and split_part(name,'/',1)=(select auth.uid())::text
  and name ~ '^[a-f0-9-]+/avatar\.(jpg|png|webp)$'
);
create policy avatar_owner_select on storage.objects for select to authenticated using (
  bucket_id='member-avatars' and split_part(name,'/',1)=(select auth.uid())::text
);
create policy avatar_owner_update on storage.objects for update to authenticated
  using (bucket_id='member-avatars' and split_part(name,'/',1)=(select auth.uid())::text)
  with check (bucket_id='member-avatars' and split_part(name,'/',1)=(select auth.uid())::text and name ~ '^[a-f0-9-]+/avatar\.(jpg|png|webp)$');
create policy avatar_owner_delete on storage.objects for delete to authenticated using (
  bucket_id='member-avatars' and split_part(name,'/',1)=(select auth.uid())::text
);
