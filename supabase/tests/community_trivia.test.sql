begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(18);
insert into auth.users (id,email) values
  ('00000000-0000-4000-8000-000000002227','trivia-member@example.test'),
  ('00000000-0000-4000-8000-000000002228','trivia-other@example.test');
select ok(not has_table_privilege('anon','community_private.community_trivia_keys','select'),'Guest cannot read answer keys');
select ok(not has_table_privilege('authenticated','community_private.community_trivia_keys','select'),'Member cannot read answer keys');
select ok(not has_function_privilege('authenticated','public.save_community_trivia(text,text,jsonb,timestamptz,uuid)','execute'),'Only Worker authorizes trivia editing');
select ok(not has_function_privilege('authenticated','public.read_community_trivia_result(uuid,uuid)','execute'),'Member cannot query results by supplying a different member ID');
select ok(not has_function_privilege('authenticated','public.submit_community_trivia(uuid,uuid,integer[])','execute'),'Member cannot submit a forged member ID');
set local role service_role;
select throws_ok($$select save_community_trivia('Quiz fixture','Answer both','[{"prompt":"One?","options":["A","B"],"correct":1}]')$$,
  'P0001','Add two to ten questions','Quiz needs multiple questions');
select lives_ok($$select save_community_trivia('Quiz fixture','Answer both','[{"prompt":"One?","options":["A","B"],"correct":1,"explanation":"Only shown after submitting"},{"prompt":"Two?","options":["C","D"],"correct":2,"explanation":"Second explanation"}]')$$,
  'Quiz draft with private keys is created');
select is((select trivia_questions->0 ? 'correct' from community_activities where title='Quiz fixture'),false,'Public question omits correct answer');
select is((select trivia_questions->0 ? 'explanation' from community_activities where title='Quiz fixture'),false,'Public question omits explanation');
select throws_ok($$select submit_community_trivia((select id from community_activities where title='Quiz fixture'),'00000000-0000-4000-8000-000000002227',array[1,2])$$,
  'P0001','This trivia is closed','Draft does not accept answers');
update community_activities set published=true where title='Quiz fixture';
select is(read_community_trivia_result((select id from community_activities where title='Quiz fixture'),'00000000-0000-4000-8000-000000002227'),null::jsonb,'No key before participation');
select throws_ok($$select enter_community_activity((select id from community_activities where title='Quiz fixture'),'00000000-0000-4000-8000-000000002227',1)$$,
  'P0001','Submit the complete trivia quiz','Legacy endpoint cannot consume an attempt');
select throws_ok($$select submit_community_trivia((select id from community_activities where title='Quiz fixture'),'00000000-0000-4000-8000-000000002227',array[1,3])$$,
  'P0001','Select a listed answer for each question','Answer positions validated before insert');
select lives_ok($$select submit_community_trivia((select id from community_activities where title='Quiz fixture'),'00000000-0000-4000-8000-000000002227',array[1,2])$$,
  'Complete attempt is written atomically');
select is((read_community_trivia_result((select id from community_activities where title='Quiz fixture'),'00000000-0000-4000-8000-000000002227')->>'points')::integer,5,'Perfect score earns existing leaderboard award');
select is(read_community_trivia_result((select id from community_activities where title='Quiz fixture'),'00000000-0000-4000-8000-000000002228'),null::jsonb,'Another member has no review until submitting');
select throws_ok($$select submit_community_trivia((select id from community_activities where title='Quiz fixture'),'00000000-0000-4000-8000-000000002227',array[1,1])$$,
  'P0001','You already participated','Attempts cannot be replaced or awarded twice');
update community_activities set published=false where title='Quiz fixture';
select throws_ok($$select save_community_trivia('Quiz fixture','Answer both','[{"prompt":"One?","options":["A","B"],"correct":1},{"prompt":"Two?","options":["C","D"],"correct":2}]',p_id=>(select id from community_activities where title='Quiz fixture'))$$,
  'P0001','Only unpublished trivia without attempts can be edited','Keys are frozen after an attempt');
reset role;
select * from finish();
rollback;
