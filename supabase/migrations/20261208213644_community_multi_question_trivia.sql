alter table public.community_activities
  add column trivia_questions jsonb,
  add constraint community_trivia_questions_check check (
    trivia_questions is null or
    (kind = 'quiz' and jsonb_typeof(trivia_questions) = 'array'
      and jsonb_array_length(trivia_questions) between 2 and 10)
  );

-- Supports both the shared hourly participation limit and owner history queries.
create index community_entries_member_time_idx on public.community_entries(member_id, created_at desc);

create table community_private.community_trivia_keys (
  activity_id uuid primary key references public.community_activities(id) on delete cascade,
  answers jsonb not null
);
alter table community_private.community_trivia_keys enable row level security;
revoke all on community_private.community_trivia_keys from public, anon, authenticated;
grant usage on schema community_private to service_role;
grant select, insert, update on community_private.community_trivia_keys to service_role;

create function public.save_community_trivia(
  p_title text, p_prompt text, p_questions jsonb,
  p_closes_at timestamptz default null, p_id uuid default null
) returns uuid language plpgsql set search_path = '' as $$
declare
  activity public.community_activities%rowtype;
  saved_id uuid;
  public_questions jsonb := '[]';
  answer_keys jsonb := '[]';
  question jsonb;
  choices text[];
  correct integer;
  explanation text;
begin
  if p_questions is null or jsonb_typeof(p_questions) <> 'array' then
    raise exception 'Add two to ten questions';
  end if;
  if jsonb_array_length(p_questions) not between 2 and 10 then
    raise exception 'Add two to ten questions';
  end if;
  if p_closes_at <= now() then raise exception 'Set a future closing time'; end if;
  for question in select value from jsonb_array_elements(p_questions) loop
    if coalesce(length(btrim(question->>'prompt')), 0) not between 1 and 240
       or jsonb_typeof(question->'prompt') is distinct from 'string'
       or jsonb_typeof(question->'options') is distinct from 'array'
       or jsonb_typeof(question->'correct') is distinct from 'number'
       or (question->>'correct') !~ '^[1-6]$'
       or (question ? 'explanation' and jsonb_typeof(question->'explanation') <> 'string')
    then raise exception 'Complete each question and select its answer'; end if;
    choices := array(select btrim(value) from jsonb_array_elements_text(question->'options'));
    correct := (question->>'correct')::integer;
    explanation := coalesce(btrim(question->>'explanation'), '');
    if cardinality(choices) not between 2 and 6 or correct > cardinality(choices)
       or length(explanation) > 500
       or exists(select 1 from jsonb_array_elements(question->'options') as option where jsonb_typeof(option) <> 'string')
       or exists(select 1 from unnest(choices) as option where length(option) not between 1 and 120)
       or cardinality(choices) <> (select count(distinct lower(option)) from unnest(choices) as option)
    then raise exception 'Each question needs distinct choices and a valid answer'; end if;
    public_questions := public_questions || jsonb_build_array(jsonb_build_object('prompt', btrim(question->>'prompt'), 'options', choices));
    answer_keys := answer_keys || jsonb_build_array(jsonb_build_object('correct', correct, 'explanation', explanation));
  end loop;

  if p_id is not null then
    select * into activity from public.community_activities where id = p_id for update;
    if not found or activity.trivia_questions is null or activity.published
      or exists (select 1 from public.community_entries where activity_id = p_id)
    then raise exception 'Only unpublished trivia without attempts can be edited'; end if;
  end if;
  choices := array(select value from jsonb_array_elements_text(public_questions->0->'options'));
  if p_id is null then
    insert into public.community_activities (kind, title, prompt, options, closes_at, trivia_questions)
      values ('quiz', p_title, p_prompt, choices, p_closes_at, public_questions) returning id into saved_id;
  else
    update public.community_activities set title = p_title, prompt = p_prompt, options = choices,
      closes_at = p_closes_at, trivia_questions = public_questions where id = p_id;
    saved_id := p_id;
  end if;
  insert into community_private.community_trivia_keys(activity_id, answers)
    values (saved_id, answer_keys) on conflict (activity_id) do update set answers = excluded.answers;
  return saved_id;
end;
$$;

create function public.read_community_trivia_keys(p_activity uuid)
returns jsonb language sql stable set search_path = '' as $$
  select answers from community_private.community_trivia_keys where activity_id = p_activity;
$$;

create function public.read_community_trivia_result(p_activity uuid, p_member uuid)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('points', e.points, 'answers', e.response::jsonb, 'key', k.answers)
  from public.community_entries e
  join public.community_activities a on a.id = e.activity_id and a.published and a.trivia_questions is not null
  join community_private.community_trivia_keys k on k.activity_id = a.id
  where e.activity_id = p_activity and e.member_id = p_member
    and e.choice is null and e.status = 'recorded';
$$;

create function public.submit_community_trivia(p_activity uuid, p_member uuid, p_answers integer[])
returns void language plpgsql set search_path = '' as $$
declare
  activity public.community_activities%rowtype;
  answer_keys jsonb;
  question_count integer;
  perfect boolean := true;
begin
  select * into activity from public.community_activities where id = p_activity and published for share;
  if not found or activity.trivia_questions is null
    or (activity.closes_at is not null and activity.closes_at <= now())
  then raise exception 'This trivia is closed'; end if;
  question_count := jsonb_array_length(activity.trivia_questions);
  if p_answers is null or cardinality(p_answers) <> question_count
  then raise exception 'Answer every question'; end if;
  select answers into strict answer_keys from community_private.community_trivia_keys where activity_id = p_activity;

  for i in 1..question_count loop
    if p_answers[i] is null or p_answers[i] < 1
      or p_answers[i] > jsonb_array_length(activity.trivia_questions->(i-1)->'options')
    then raise exception 'Select a listed answer for each question'; end if;
    if p_answers[i] <> (answer_keys->(i-1)->>'correct')::integer then perfect := false; end if;
  end loop;
  perform pg_advisory_xact_lock(hashtextextended('community-entry:' || p_member::text,0));
  if (select count(*) from public.community_entries where member_id=p_member and created_at>now()-interval '1 hour') >= 20
  then raise exception 'Please try again later'; end if;

  insert into public.community_entries(activity_id, member_id, response, status, points)
    values (p_activity, p_member, to_jsonb(p_answers)::text, 'recorded', case when perfect then 5 else 0 end)
    on conflict (activity_id, member_id) do nothing;
  if not found then raise exception 'You already participated'; end if;
end;
$$;

revoke all on function public.save_community_trivia(text,text,jsonb,timestamptz,uuid),
  public.read_community_trivia_keys(uuid), public.read_community_trivia_result(uuid,uuid),
  public.submit_community_trivia(uuid,uuid,integer[]) from public, anon, authenticated;
grant execute on function public.save_community_trivia(text,text,jsonb,timestamptz,uuid),
  public.read_community_trivia_keys(uuid), public.read_community_trivia_result(uuid,uuid),
  public.submit_community_trivia(uuid,uuid,integer[]) to service_role;

create or replace function public.enter_community_activity(p_activity uuid,p_member uuid,p_choice integer default null,p_response text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare activity public.community_activities%rowtype; result text; award integer := 0;
begin
  select * into activity from public.community_activities where id=p_activity and published for share;
  if not found or (activity.closes_at is not null and activity.closes_at <= now()) then raise exception 'This activity is closed'; end if;
  if activity.trivia_questions is not null then raise exception 'Submit the complete trivia quiz'; end if;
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

