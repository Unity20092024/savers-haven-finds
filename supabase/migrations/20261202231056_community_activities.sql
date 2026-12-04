create table public.community_activities (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('poll','quiz','challenge','discussion')),
  title text not null check (length(btrim(title)) between 3 and 100),
  prompt text not null check (length(btrim(prompt)) between 4 and 1200),
  options text[] not null default '{}',
  published boolean not null default false,
  closes_at timestamptz,
  created_at timestamptz not null default now(),
  check ((kind in ('poll','quiz') and cardinality(options) between 2 and 6)
    or (kind in ('challenge','discussion') and cardinality(options)=0))
);
create index community_activities_published_idx on public.community_activities (created_at desc) where published;
alter table public.community_activities enable row level security;
revoke all on public.community_activities from public, anon, authenticated;
grant select on public.community_activities to anon, authenticated;
grant all on public.community_activities to service_role;
create policy community_activities_public_read on public.community_activities for select using (published);

create table community_private.community_quiz_keys (
  activity_id uuid primary key references public.community_activities(id) on delete cascade,
  correct_option integer not null check (correct_option between 1 and 6)
);

create table public.community_entries (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.community_activities(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  choice integer check (choice between 1 and 6),
  response text check (length(btrim(response)) between 3 and 1000),
  status text not null check (status in ('recorded','correct','incorrect','pending','approved','rejected')),
  points integer not null default 0 check (points in (0, 5, 15)),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (activity_id, member_id),
  check ((choice is null) <> (response is null))
);
create index community_entries_member_idx on public.community_entries(member_id);
create index community_entries_pending_idx on public.community_entries(created_at) where status='pending';
alter table public.community_entries enable row level security;
revoke all on public.community_entries from public, anon, authenticated;
grant select on public.community_entries to authenticated;
grant all on public.community_entries to service_role;
create policy community_entries_owner_read on public.community_entries for select to authenticated
  using (member_id=(select auth.uid()));

create table public.community_ranking_preferences (
  member_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  opted_in boolean not null default false
);
alter table public.community_ranking_preferences enable row level security;
revoke all on public.community_ranking_preferences from public, anon, authenticated;
grant select on public.community_ranking_preferences to authenticated;
grant insert(opted_in), update(opted_in) on public.community_ranking_preferences to authenticated;
grant all on public.community_ranking_preferences to service_role;
create policy community_ranking_preferences_owner on public.community_ranking_preferences to authenticated
  using (member_id=(select auth.uid())) with check (member_id=(select auth.uid()));

create function public.create_community_activity(
  p_kind text,p_title text,p_prompt text,p_options text[],p_correct_option integer default null,p_closes_at timestamptz default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  if p_kind='quiz' and (p_correct_option is null or p_correct_option < 1 or p_correct_option > cardinality(p_options)) then
    raise exception 'Select a valid correct answer';
  end if;
  if p_closes_at is not null and p_closes_at <= now() then raise exception 'Set a future closing time'; end if;
  if exists(select 1 from unnest(p_options) as opt where opt is null or length(btrim(opt)) not between 1 and 120)
    or cardinality(p_options) <> (select count(distinct lower(btrim(opt))) from unnest(p_options) as opt) then
    raise exception 'Enter distinct options of 1 to 120 characters each';
  end if;
  insert into public.community_activities(kind,title,prompt,options,closes_at)
    values(p_kind,p_title,p_prompt,p_options,p_closes_at) returning id into new_id;
  if p_kind='quiz' then
    insert into community_private.community_quiz_keys(activity_id,correct_option) values(new_id,p_correct_option);
  end if;
  return new_id;
end;
$$;

create function public.enter_community_activity(p_activity uuid,p_member uuid,p_choice integer default null,p_response text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare activity public.community_activities%rowtype; result text; award integer := 0;
begin
  select * into activity from public.community_activities where id=p_activity and published for share;
  if not found or (activity.closes_at is not null and activity.closes_at <= now()) then raise exception 'This activity is closed'; end if;
  -- Serialize each member's rolling limit before inserting.
  perform pg_advisory_xact_lock(hashtextextended('community-entry:' || p_member::text,0));
  if (select count(*) from public.community_entries where member_id=p_member and created_at>now()-interval '1 hour') >= 20 then
    raise exception 'Please try again later';
  end if;
  if activity.kind in ('poll','quiz') then
    if p_choice is null or p_choice < 1 or p_choice > cardinality(activity.options) or p_response is not null then raise exception 'Select a listed answer'; end if;
    result := 'recorded';
    if activity.kind='quiz' then
      if p_choice=(select correct_option from community_private.community_quiz_keys where activity_id=p_activity) then
        result := 'correct'; award := 5;
      else
        result := 'incorrect';
      end if;
    end if;
  else
    if p_choice is not null or p_response is null or length(btrim(p_response)) not between 3 and 1000 then
      raise exception 'Enter a response of 3 to 1000 characters';
    end if;
    result := 'pending';
  end if;
  insert into public.community_entries(activity_id,member_id,choice,response,status,points)
    values(p_activity,p_member,p_choice,p_response,result,award)
    on conflict (activity_id,member_id) do nothing;
  if not found then raise exception 'You already participated'; end if;
  return result;
end;
$$;

create function public.review_community_entry(p_entry uuid,p_reviewer uuid,p_approve boolean)
returns boolean language sql set search_path = '' as $$
  with changed as (
    update public.community_entries e set
      status=case when p_approve then 'approved' else 'rejected' end,
      points=case when p_approve and a.kind='challenge' then 15 else 0 end,
      reviewed_by=p_reviewer,reviewed_at=now()
    from public.community_activities a
    where a.id=e.activity_id and e.id=p_entry and e.status='pending' and e.member_id<>p_reviewer
    returning e.id
  ) select exists(select 1 from changed);
$$;

create function public.community_activity_rollup()
returns table(activity_id uuid,choice integer,votes bigint,response text,display_name text)
language sql stable set search_path = '' as $$
  select e.activity_id,e.choice,count(*),null::text,null::text
  from public.community_entries e join public.community_activities a on a.id=e.activity_id
  where a.published and a.kind='poll' and e.status='recorded'
  group by e.activity_id,e.choice
  union all
  select e.activity_id,null::integer,1::bigint,e.response,coalesce(p.display_name,'Community member')
  from public.community_entries e join public.community_activities a on a.id=e.activity_id
  left join public.member_profiles p on p.id=e.member_id
  where a.published and a.kind='discussion' and e.status='approved';
$$;

create function public.community_leaderboard()
returns table(username text,display_name text,points bigint)
language sql stable set search_path = '' as $$
  select p.username,p.display_name,sum(e.points)
  from public.community_entries e join public.community_ranking_preferences r on r.member_id=e.member_id and r.opted_in
  join public.member_profiles p on p.id=e.member_id
  join public.community_activities a on a.id=e.activity_id and a.published
  where e.points>0
  group by p.username,p.display_name
  order by sum(e.points) desc,p.username asc limit 25;
$$;

revoke all on function public.create_community_activity(text,text,text,text[],integer,timestamptz),
 public.enter_community_activity(uuid,uuid,integer,text), public.review_community_entry(uuid,uuid,boolean),
 public.community_activity_rollup(), public.community_leaderboard() from public, anon, authenticated;
grant execute on function public.create_community_activity(text,text,text,text[],integer,timestamptz),
 public.enter_community_activity(uuid,uuid,integer,text), public.review_community_entry(uuid,uuid,boolean),
 public.community_activity_rollup(), public.community_leaderboard() to service_role;
