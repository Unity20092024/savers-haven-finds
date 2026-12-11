create table public.articles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{0,139}$'),
  title text not null check (length(trim(title)) between 1 and 160),
  excerpt text not null default '' check (length(excerpt) <= 600),
  topic text not null default '' check (length(topic) <= 60),
  image_url text not null default '' check (length(image_url) <= 1200),
  image_alt text not null default '' check (length(image_alt) <= 180),
  author_name text not null check (length(trim(author_name)) between 1 and 80),
  author_avatar_url text not null default '' check (length(author_avatar_url) <= 1200),
  blocks jsonb not null default '[]' check (jsonb_typeof(blocks) = 'array' and jsonb_array_length(blocks) <= 100 and octet_length(blocks::text) <= 150000),
  appearance jsonb not null default '{}' check (jsonb_typeof(appearance) = 'object' and octet_length(appearance::text) <= 10000),
  published_at timestamptz,
  first_published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  view_count integer not null default 0 check (view_count >= 0)
);
create index articles_published_idx on public.articles (published_at desc) where published_at is not null;
alter table public.articles enable row level security;
revoke all on public.articles from public,anon,authenticated,service_role;
grant select on public.articles to anon,authenticated;
grant insert (slug,title,excerpt,topic,image_url,image_alt,author_name,author_avatar_url,blocks,appearance,published_at),
  update (slug,title,excerpt,topic,image_url,image_alt,author_name,author_avatar_url,blocks,appearance,published_at)
  on public.articles to authenticated;
grant all on public.articles to service_role;

create policy articles_public on public.articles for select using (published_at <= now());
create policy articles_admin_select on public.articles for select to authenticated
  using ((select public.has_role(auth.uid(),'admin')));
create policy articles_admin_insert on public.articles for insert to authenticated
  with check ((select public.has_role(auth.uid(),'admin')));
create policy articles_admin_update on public.articles for update to authenticated
  using ((select public.has_role(auth.uid(),'admin')))
  with check ((select public.has_role(auth.uid(),'admin')));

create function community_private.update_article()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.view_count is distinct from old.view_count then return new; end if;
    if (old.first_published_at is not null or old.published_at <= now()) and new.slug <> old.slug then
      raise exception 'Published article links are permanent';
    end if;
    new.first_published_at := coalesce(old.first_published_at,
      case when old.published_at <= now() then old.published_at end);
  end if;
  if new.first_published_at is null and new.published_at <= now() then
    new.first_published_at := new.published_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger update_article before insert or update on public.articles for each row
  execute function community_private.update_article();

create table community_private.article_view_events (
  article_id uuid not null references public.articles(id) on delete cascade,
  visitor_hash text not null,
  hour_bucket timestamptz not null,
  primary key(article_id,visitor_hash,hour_bucket)
);
create index article_view_events_age_idx on community_private.article_view_events(hour_bucket);

create function public.record_article_view(p_article_id uuid, p_visitor_hash text)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare aggregate_views integer;
begin
  if p_visitor_hash is null or p_visitor_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid visitor identifier';
  end if;
  if not exists(select 1 from public.articles where id=p_article_id and published_at<=now()) then
    return null;
  end if;
  insert into community_private.article_view_events values(p_article_id,p_visitor_hash,date_trunc('hour',now()))
  on conflict do nothing;
  if found then
    update public.articles set view_count=view_count+1 where id=p_article_id and published_at<=now()
    returning view_count into aggregate_views;
  else
    select view_count into aggregate_views from public.articles where id=p_article_id and published_at<=now();
  end if;
  if random() < 0.01 then
    delete from community_private.article_view_events where (article_id,visitor_hash,hour_bucket) in (
      select article_id,visitor_hash,hour_bucket from community_private.article_view_events
      where hour_bucket < now() - interval '48 hours' limit 500 for update skip locked
    );
  end if;
  return aggregate_views;
end;
$$;
revoke all on function public.record_article_view(uuid,text) from public,anon,authenticated;
grant execute on function public.record_article_view(uuid,text) to service_role;
