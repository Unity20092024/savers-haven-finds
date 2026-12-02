-- Saved articles belong to the signed-in member.
create table public.member_saved_articles (
  member_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  article_id uuid not null references public.articles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (member_id, article_id)
);
create index member_saved_articles_article_idx on public.member_saved_articles(article_id);
alter table public.member_saved_articles enable row level security;
revoke all on public.member_saved_articles from public, anon, authenticated, service_role;
grant select, delete on public.member_saved_articles to authenticated;
grant insert (article_id) on public.member_saved_articles to authenticated;
grant all on public.member_saved_articles to service_role;
create policy saved_articles_owner_read on public.member_saved_articles for select to authenticated
  using (member_id = (select auth.uid()));
create policy saved_articles_owner_delete on public.member_saved_articles for delete to authenticated
  using (member_id = (select auth.uid()));
create policy saved_articles_owner_insert on public.member_saved_articles for insert to authenticated
  with check (member_id = (select auth.uid()) and exists (
    select 1 from public.articles a where a.id = article_id and a.published_at <= now()
  ));
create trigger article_save_rate before insert on public.member_saved_articles
  for each row execute function community_private.limit_member_write('120','1 hour');

-- Historical figures are evidence-backed records, separate from raw activity and ranking.
create table public.historical_engagement_entries (
  id uuid primary key default gen_random_uuid(),
  subject_kind text not null check (subject_kind in ('product','article')),
  subject_id uuid not null,
  subject_title text not null default '',
  metric text not null check (metric in ('upvotes','downvotes','views','comments','saves')),
  window_start date not null,
  window_end date not null check (window_end >= window_start),
  total integer not null check (total >= 0),
  evidence text not null check (length(trim(evidence)) between 5 and 600),
  reason text not null check (length(trim(reason)) between 5 and 600),
  supersedes_id uuid unique references public.historical_engagement_entries(id),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  check (subject_kind <> 'article' or metric = 'views')
);
create index historical_engagement_subject_idx on public.historical_engagement_entries(subject_kind, subject_id, created_at desc);
alter table public.historical_engagement_entries enable row level security;
revoke all on public.historical_engagement_entries from public, anon, authenticated, service_role;
grant select on public.historical_engagement_entries to authenticated, service_role;
grant insert (subject_kind,subject_id,metric,window_start,window_end,total,evidence,reason,supersedes_id)
  on public.historical_engagement_entries to authenticated;
create policy engagement_history_staff_read on public.historical_engagement_entries for select to authenticated
  using ((select public.has_role(auth.uid(),'admin')));
create policy engagement_history_staff_add on public.historical_engagement_entries for insert to authenticated
  with check (created_by = (select auth.uid()) and (select public.has_role(auth.uid(),'admin')));

create function community_private.validate_engagement_history()
returns trigger language plpgsql set search_path = '' as $$
declare previous public.historical_engagement_entries%rowtype;
begin
  if new.window_end > current_date then
    raise exception 'Historical periods must end today or earlier';
  end if;
  if new.supersedes_id is not null then
    select * into previous from public.historical_engagement_entries where id = new.supersedes_id;
    if not found or (previous.subject_kind, previous.subject_id, previous.metric, previous.window_start, previous.window_end)
      is distinct from (new.subject_kind, new.subject_id, new.metric, new.window_start, new.window_end) then
      raise exception 'A correction must match the subject, metric and period of its predecessor';
    end if;
    new.subject_title := previous.subject_title;
  elsif new.subject_kind = 'product' then
    select title into new.subject_title from public.products where id = new.subject_id;
  else
    select title into new.subject_title from public.articles where id = new.subject_id;
  end if;
  if new.subject_title is null then raise exception 'The subject does not exist'; end if;
  return new;
end;
$$;
create trigger validate_engagement_history before insert on public.historical_engagement_entries
  for each row execute function community_private.validate_engagement_history();

create function public.get_recorded_product_engagement()
returns table(product_id uuid, views integer, upvotes integer, downvotes integer, comments integer, saves integer)
language sql stable set search_path = '' as $$
  with views as (select product_id,count(*)::integer as total from public.product_views group by product_id),
  votes as (select product_id,count(*) filter(where vote_type='up')::integer as up,
    count(*) filter(where vote_type='down')::integer as down from public.product_votes group by product_id),
  comments as (select product_id,count(*)::integer as total from public.product_comments where status='visible' group by product_id),
  saves as (select product_id,count(distinct member_id)::integer as total from public.member_saved_products group by product_id)
  select p.id,coalesce(views.total,0),coalesce(votes.up,0),coalesce(votes.down,0),coalesce(comments.total,0),coalesce(saves.total,0)
  from public.products p left join views on views.product_id=p.id left join votes on votes.product_id=p.id
    left join comments on comments.product_id=p.id left join saves on saves.product_id=p.id;
$$;
revoke all on function public.get_recorded_product_engagement() from public, anon, authenticated;
grant execute on function public.get_recorded_product_engagement() to service_role;
