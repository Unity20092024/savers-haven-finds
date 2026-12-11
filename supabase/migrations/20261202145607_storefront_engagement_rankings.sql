-- Index the time filters without rewriting historical activity.
create index product_votes_recent_idx on public.product_votes(created_at, product_id);
create index product_comments_recent_visible_idx on public.product_comments(created_at, product_id)
  where status = 'visible';
create index member_saves_recent_idx on public.member_saved_products(created_at, product_id);
create index product_views_recent_idx on public.product_views(viewed_at, product_id);

-- A changed vote is recent activity. Unchanged votes retain their original timestamps.
create function community_private.date_changed_vote()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.vote_type is distinct from old.vote_type then new.created_at := now(); end if;
  return new;
end;
$$;
create trigger date_changed_vote before update of vote_type on public.product_votes
  for each row execute function community_private.date_changed_vote();

-- Guests use a server-only wrapper and a persisted per-browser-key write limit.
create table community_private.guest_vote_rate (
  voter_key_hash text primary key,
  window_started timestamptz not null,
  attempts integer not null
);
create index guest_vote_rate_expiry_idx on community_private.guest_vote_rate(window_started);

create function public.cast_guest_storefront_vote(p_product_id uuid, p_voter_key text, p_vote_type text, p_network_key text default null)
returns table (thumbs_up integer, thumbs_down integer, user_vote text)
language plpgsql security definer set search_path = ''
as $$
declare request_count integer;
begin
  if p_voter_key is null or length(trim(p_voter_key)) < 8 or length(p_voter_key) > 128
    or left(lower(p_voter_key), 7) = 'member:' then
    raise exception 'Invalid guest voter key' using errcode = '22023';
  end if;

  insert into community_private.guest_vote_rate as rate (voter_key_hash, window_started, attempts)
  values (pg_catalog.md5(p_voter_key), now(), 1)
  on conflict (voter_key_hash) do update set
    attempts = case when rate.window_started <= now() - interval '10 minutes' then 1 else rate.attempts + 1 end,
    window_started = case when rate.window_started <= now() - interval '10 minutes' then now() else rate.window_started end
  returning attempts into request_count;
  if request_count > 30 then
    raise exception 'Vote rate exceeded. Try again later.' using errcode = 'P0001';
  end if;

  -- The Worker supplies a keyed hash of the platform-provided client IP when available.
  if p_network_key is not null and p_network_key ~ '^[0-9a-f]{64}$' then
    insert into community_private.guest_vote_rate as rate (voter_key_hash, window_started, attempts)
    values ('network:' || p_network_key, now(), 1)
    on conflict (voter_key_hash) do update set
      attempts = case when rate.window_started <= now() - interval '10 minutes' then 1 else rate.attempts + 1 end,
      window_started = case when rate.window_started <= now() - interval '10 minutes' then now() else rate.window_started end
    returning attempts into request_count;
    if request_count > 80 then
      raise exception 'Vote rate exceeded. Try again later.' using errcode = 'P0001';
    end if;
  end if;

  if pg_catalog.random() < 0.01 then
    delete from community_private.guest_vote_rate where voter_key_hash in (
      select voter_key_hash from community_private.guest_vote_rate
      where window_started < now() - interval '1 hour' limit 500 for update skip locked
    );
  end if;

  return query select * from public.cast_recorded_product_vote(p_product_id, p_voter_key, p_vote_type);
end;
$$;
revoke all on function public.cast_guest_storefront_vote(uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.cast_guest_storefront_vote(uuid,text,text,text) to service_role;

-- Service-only aggregate. No individual voter, viewer or member identifiers cross the API.
create function public.get_recent_product_engagement(p_days integer)
returns table (product_id uuid, upvotes integer, downvotes integer, comments integer, saves integer, views integer)
language sql stable set search_path = ''
as $$
  with period as (select now() - make_interval(days => greatest(1, least(coalesce(p_days,7),90))) as since),
  votes as (
    select v.product_id, count(*) filter (where v.vote_type = 'up')::integer as upvotes,
      count(*) filter (where v.vote_type = 'down')::integer as downvotes
    from public.product_votes v, period where v.created_at >= period.since group by v.product_id
  ), discussion as (
    select c.product_id, count(*)::integer as comments from public.product_comments c, period
    where c.created_at >= period.since and c.status = 'visible' group by c.product_id
  ), saved as (
    select s.product_id, count(distinct s.member_id)::integer as saves from public.member_saved_products s, period
    where s.created_at >= period.since group by s.product_id
  ), viewed as (
    select v.product_id, count(distinct v.voter_key)::integer as views from public.product_views v, period
    where v.viewed_at >= period.since group by v.product_id
  )
  select p.id, coalesce(v.upvotes,0), coalesce(v.downvotes,0),
    coalesce(d.comments,0), coalesce(s.saves,0), coalesce(w.views,0)
  from public.products p
  left join votes v on v.product_id = p.id
  left join discussion d on d.product_id = p.id
  left join saved s on s.product_id = p.id
  left join viewed w on w.product_id = p.id
  where p.is_published and (v.product_id is not null or d.product_id is not null
    or s.product_id is not null or w.product_id is not null);
$$;
revoke all on function public.get_recent_product_engagement(integer) from public, anon, authenticated;
grant execute on function public.get_recent_product_engagement(integer) to service_role;
