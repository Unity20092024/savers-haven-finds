-- The existing poll migration is a prerequisite. Keep its participation and results APIs.
alter table public.community_activities drop constraint community_poll_format_options;
alter table public.community_activities add constraint community_poll_format_options check (
  (poll_format is null and cardinality(option_images) = 0)
  or (poll_format is not null and poll_format in ('versus', 'either-or', 'love-hate') and kind = 'poll'
    and cardinality(options) = 2 and cardinality(option_images) = 2)
);

create or replace function public.save_community_matchup(
  p_format text, p_title text, p_prompt text, p_options text[], p_images text[],
  p_closes_at timestamptz default null, p_id uuid default null
) returns uuid language plpgsql set search_path = '' as $$
declare
  activity public.community_activities%rowtype;
  saved_id uuid;
begin
  if p_format is null or p_format not in ('versus', 'either-or', 'love-hate')
    or p_options is null or cardinality(p_options) <> 2
    or p_images is null or cardinality(p_images) <> 2
    or exists (
      select 1 from unnest(p_images) as image
      where image is null or length(image) > 1200
        or (image <> '' and image !~ '^https://[^/?#[:space:]@]+([/?#][^[:space:]]*)?$'
          and image !~ '^storage:products/article-media/([a-f0-9-]{36}|sha256-[a-f0-9]{64})[.]jpg$')
    )
    or exists (
      select 1 from unnest(p_options) as option
      where option is null or length(btrim(option)) not between 1 and 120
    )
    or lower(btrim(p_options[1])) = lower(btrim(p_options[2]))
    or (p_format = 'love-hate' and p_options <> array['Love it', 'Hate it'])
  then raise exception 'Enter two distinct choices with valid HTTPS image URLs'; end if;
  if p_closes_at <= now() then raise exception 'Set a future closing time'; end if;

  if p_id is null then
    saved_id := public.create_community_activity(
      'poll', p_title, p_prompt, p_options, p_closes_at => p_closes_at
    );
  else
    select * into activity from public.community_activities where id = p_id for update;
    if not found or activity.poll_format is distinct from p_format or activity.published
      or exists (select 1 from public.community_entries where activity_id = p_id)
    then raise exception 'Only unpublished matchups without votes can be edited'; end if;
    saved_id := p_id;
  end if;

  update public.community_activities
    set title = p_title, prompt = p_prompt, options = p_options, option_images = p_images,
      poll_format = p_format, closes_at = p_closes_at
    where id = saved_id;
  return saved_id;
end;
$$;

revoke all on function public.save_community_matchup(text,text,text,text[],text[],timestamptz,uuid)
  from public, anon, authenticated;
grant execute on function public.save_community_matchup(text,text,text,text[],text[],timestamptz,uuid)
  to service_role;
