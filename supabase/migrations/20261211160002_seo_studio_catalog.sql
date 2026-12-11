-- Install the search indexes before exposing the administrator catalog.
create extension if not exists pg_trgm with schema extensions;

alter table public.products add column seo_slug_locked boolean not null default true;
alter table public.products alter column seo_slug_locked set default false;
alter table public.community_activities
  add column seo_slug text unique check (seo_slug ~ '^[a-z0-9][a-z0-9-]{0,139}$'),
  add column seo_slug_locked boolean not null default false,
  add column social_metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(social_metadata) = 'object' and octet_length(social_metadata::text) <= 8000);
update public.community_activities set seo_slug_locked = true where published;

create function community_private.lock_content_slug()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'products' then
    if tg_op = 'UPDATE' then
      if (old.seo_slug_locked or old.is_published) and old.slug is distinct from new.slug then
        raise exception 'Published product links are permanent';
      end if;
      new.seo_slug_locked := old.seo_slug_locked or old.is_published;
    end if;
    new.seo_slug_locked := new.seo_slug_locked or new.is_published;
  else
    if tg_op = 'UPDATE' then
      if (old.seo_slug_locked or old.published) and old.seo_slug is distinct from new.seo_slug then
        raise exception 'Published activity links are permanent';
      end if;
      new.seo_slug_locked := old.seo_slug_locked or old.published;
    end if;
    new.seo_slug_locked := new.seo_slug_locked or new.published;
  end if;
  return new;
end;
$$;
create trigger product_seo_slug before insert or update on public.products
  for each row execute function community_private.lock_content_slug();
create trigger activity_seo_slug before insert or update on public.community_activities
  for each row execute function community_private.lock_content_slug();

create index seo_product_search_idx on public.products using gin
  ((coalesce(title,'') || ' ' || coalesce(slug,'') || ' ' || coalesce(short_description,'')) extensions.gin_trgm_ops);
create index seo_product_category_list_idx on public.products (category_id, created_at desc, id);
create index seo_product_list_idx on public.products (created_at desc, id);
create index seo_article_search_idx on public.articles using gin
  ((title || ' ' || slug || ' ' || excerpt || ' ' || topic || ' ' ||
    coalesce(appearance->'social'->>'focusKeyword','') || ' ' ||
    coalesce(appearance->'social'->>'secondaryKeywords','')) extensions.gin_trgm_ops);
create index seo_article_list_idx on public.articles (updated_at desc, id);
create index seo_activity_search_idx on public.community_activities using gin
  ((title || ' ' || coalesce(seo_slug,'') || ' ' || prompt || ' ' ||
    coalesce(social_metadata->>'focusKeyword','') || ' ' ||
    coalesce(social_metadata->>'secondaryKeywords','')) extensions.gin_trgm_ops);
create index seo_activity_list_idx on public.community_activities (kind, created_at desc, id);
create index seo_article_media_idx on public.articles ((appearance->'social'->>'image'));
create index seo_article_x_media_idx on public.articles ((appearance->'social'->'x'->>'image'));
create index seo_activity_media_idx on public.community_activities ((social_metadata->>'image')) where published;
create index seo_activity_x_media_idx on public.community_activities ((social_metadata->'x'->>'image')) where published;

create function public.admin_seo_catalog(p_kind text, p_search text, p_status text, p_category text,
  p_quality text, p_sort text, p_page integer, p_size integer)
returns jsonb language sql stable set search_path = '' as $$
  with args as (
    select '%' || replace(replace(replace(btrim(p_search), chr(92), repeat(chr(92), 2)),
      '%', chr(92) || '%'), '_', chr(92) || '_') || '%' as pattern,
      case when p_search ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then p_search::uuid end as id,
      case when p_category ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then p_category::uuid end as category_id
  ), product_settings as materialized (
    select value->'productAppearance' as appearance from public.site_settings
    where key = 'homepage_design' and p_kind = 'product'
  ), product_keywords as materialized (
    select key from product_settings, args,
      lateral jsonb_each(coalesce(appearance, '{}'::jsonb)) as item(key,value)
    where p_search <> '' and args.id is null and concat_ws(' ',
      value->'social'->>'focusKeyword', value->'social'->>'secondaryKeywords') ilike args.pattern
      and key ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  ), product_hits as materialized (
    select p.id from public.products p cross join args
    where p_kind = 'product' and p_search <> '' and args.id is null
      and (coalesce(p.title,'') || ' ' || coalesce(p.slug,'') || ' ' || coalesce(p.short_description,'')) ilike args.pattern
    union all select key::uuid from product_keywords
  ), items as (
    select p.id, p.title, p.slug, coalesce(c.name,'') as category,
      case when p.is_published then 'published' else 'draft' end as status,
      p.created_at as changed, (select appearance from product_settings)->(p.id::text)->'social' as social
    from public.products p cross join args
    left join public.categories c on c.id = p.category_id
    where p_kind = 'product' and (p_category = '' or p.category_id = args.category_id)
      and (p_search = '' or p.id = args.id or p.id in (select id from product_hits))
    union all
    select a.id, a.title, a.slug, a.topic,
      case when a.published_at <= now() then 'published' when a.published_at is not null then 'scheduled' else 'draft' end,
      a.updated_at, a.appearance->'social'
    from public.articles a cross join args
    where p_kind = 'article' and (p_category = '' or a.topic = p_category)
      and (p_search = '' or a.id = args.id or (args.id is null and
        (a.title || ' ' || a.slug || ' ' || a.excerpt || ' ' || a.topic || ' ' ||
          coalesce(a.appearance->'social'->>'focusKeyword','') || ' ' ||
          coalesce(a.appearance->'social'->>'secondaryKeywords','')) ilike args.pattern))
    union all
    select c.id, c.title, coalesce(c.seo_slug,c.id::text), '',
      case when c.published then 'published' else 'draft' end, c.created_at, c.social_metadata
    from public.community_activities c cross join args
    where c.kind = p_kind
      and (p_search = '' or c.id = args.id or (args.id is null and
        (c.title || ' ' || coalesce(c.seo_slug,'') || ' ' || c.prompt || ' ' ||
          coalesce(c.social_metadata->>'focusKeyword','') || ' ' ||
          coalesce(c.social_metadata->>'secondaryKeywords','')) ilike args.pattern))
  ), scoped as materialized (
    select id,title,slug,category,status,changed,
      case when coalesce(btrim(social->>'seoTitle'),'') <> ''
         and coalesce(btrim(social->>'seoDescription'),'') <> ''
         and coalesce(btrim(social->>'image'),'') <> '' then 'complete'
        when coalesce(btrim(social->>'seoTitle'),'') <> '' or
             coalesce(btrim(social->>'seoDescription'),'') <> '' or
             coalesce(btrim(social->>'image'),'') <> '' then 'partial'
        else 'missing' end as quality
    from items where p_status = '' or status = p_status
  ), filtered as (
    select * from scoped where p_quality = '' or quality = p_quality
  ), requested as (
    select * from filtered order by
      case when p_sort = 'title' then lower(title) end asc,
      case when p_sort = 'oldest' then changed end asc,
      case when p_sort not in ('oldest','title') then changed end desc,
      id
    limit case when p_size in (10,25,50) then p_size else 25 end
    offset (greatest(least(p_page,1000000),1)::bigint - 1) *
      case when p_size in (10,25,50) then p_size else 25 end
  )
  select jsonb_build_object(
    'rows', coalesce((select jsonb_agg(to_jsonb(r) - 'changed' order by
      case when p_sort = 'title' then lower(title) end asc,
      case when p_sort = 'oldest' then changed end asc,
      case when p_sort not in ('oldest','title') then changed end desc, id)
      from requested r), '[]'::jsonb),
    'total', (select count(*) from filtered),
    'complete', (select count(*) from scoped where quality = 'complete'),
    'partial', (select count(*) from scoped where quality = 'partial'),
    'missing', (select count(*) from scoped where quality = 'missing')
  );
$$;

-- Update only SEO fields, preserving concurrently edited design and editorial settings.
create function public.admin_save_product_seo(
  p_id uuid, p_slug text, p_social jsonb, p_expected_slug text, p_expected_social jsonb)
returns void language plpgsql set search_path = '' as $$
declare
  current_slug text;
  current_social jsonb;
begin
  select slug into current_slug from public.products where id = p_id for update;
  if not found then raise exception 'Product no longer exists'; end if;
  insert into public.site_settings (key,value,is_public) values ('homepage_design','{}',true)
  on conflict (key) do nothing;
  select coalesce(value->'productAppearance'->(p_id::text)->'social','{}'::jsonb)
    into current_social from public.site_settings where key = 'homepage_design' for update;
  if current_slug is distinct from p_expected_slug or current_social is distinct from p_expected_social then
    raise exception 'SEO changed since opening the editor. Reload before saving.';
  end if;
  if p_slug <> current_slug then update public.products set slug = p_slug where id = p_id; end if;
  update public.site_settings set value = jsonb_set(value, '{productAppearance}',
    coalesce(value->'productAppearance','{}'::jsonb) ||
      jsonb_build_object(p_id::text, coalesce(value->'productAppearance'->(p_id::text),'{}'::jsonb)
        || jsonb_build_object('social',p_social)), true)
  where key = 'homepage_design';
end;
$$;

revoke all on function public.admin_seo_catalog(text,text,text,text,text,text,integer,integer)
  from public, anon, authenticated;
grant execute on function public.admin_seo_catalog(text,text,text,text,text,text,integer,integer) to service_role;
revoke all on function public.admin_save_product_seo(uuid,text,jsonb,text,jsonb) from public, anon, authenticated;
grant execute on function public.admin_save_product_seo(uuid,text,jsonb,text,jsonb) to service_role;

-- The general administration lists filter by title independently of the SEO search text.
create index admin_product_title_search_idx on public.products using gin (title extensions.gin_trgm_ops);
create index admin_article_title_search_idx on public.articles using gin (title extensions.gin_trgm_ops);
create index admin_activity_title_search_idx on public.community_activities using gin (title extensions.gin_trgm_ops);
create index admin_category_name_search_idx on public.categories using gin (name extensions.gin_trgm_ops);
create index admin_network_name_search_idx on public.affiliate_networks using gin (name extensions.gin_trgm_ops);
create index admin_program_name_search_idx on public.affiliate_programs using gin (name extensions.gin_trgm_ops);
