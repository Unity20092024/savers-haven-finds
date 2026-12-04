begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(14);
insert into auth.users(id,email) values
 ('00000000-0000-4000-8000-000000002221','community-member@example.test'),
 ('00000000-0000-4000-8000-000000002222','community-reviewer@example.test');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000002221',true);
insert into public.member_profiles(id,username,display_name) values
 ('00000000-0000-4000-8000-000000002221','community_test_user','Community Test User');
select ok(not has_function_privilege('authenticated','public.enter_community_activity(uuid,uuid,integer,text)','execute'),'Only the Worker can submit as the verified member');
select ok(not has_schema_privilege('anon','community_private','usage'),'Visitors cannot inspect answer keys');
set local role service_role;
select lives_ok($$select public.create_community_activity('quiz','Test quiz','Which option?',array['One','Two'],2)$$,'A quiz draft and its answer key are created together');
insert into public.community_activities(kind,title,prompt,options,published) values ('poll','Test poll','Vote for an option',array['A','B'],true);
insert into public.community_activities(kind,title,prompt,published) values ('challenge','Test challenge','Describe an entry',true),('discussion','Test discussion','Share one idea',true);
select throws_ok($$select enter_community_activity((select id from community_activities where title='Test quiz'),'00000000-0000-4000-8000-000000002221',2)$$,'P0001','This activity is closed','A draft cannot accept entries');
update public.community_activities set published=true where title='Test quiz';
select is(enter_community_activity((select id from community_activities where title='Test quiz'),'00000000-0000-4000-8000-000000002221',2),'correct','An exact quiz answer earns points');
select throws_ok($$select enter_community_activity((select id from community_activities where title='Test quiz'),'00000000-0000-4000-8000-000000002221',2)$$,'P0001','You already participated','A member cannot score twice');
select is(enter_community_activity((select id from community_activities where title='Test poll'),'00000000-0000-4000-8000-000000002221',1),'recorded','A genuine poll vote is saved');
select is((select votes from community_activity_rollup() where choice=1),1::bigint,'Public poll totals aggregate stored votes');
select is(enter_community_activity((select id from community_activities where title='Test challenge'),'00000000-0000-4000-8000-000000002221',null,'My fixture challenge entry'),'pending','Challenges start in moderation');
select ok(not review_community_entry((select id from community_entries where response='My fixture challenge entry'),'00000000-0000-4000-8000-000000002221',true),'A participant cannot review their own entry');
select ok(review_community_entry((select id from community_entries where response='My fixture challenge entry'),'00000000-0000-4000-8000-000000002222',true),'A review can award challenge points');
select is((select count(*) from community_leaderboard()),0::bigint,'The leaderboard is opt-in');
insert into community_ranking_preferences(member_id,opted_in) values ('00000000-0000-4000-8000-000000002221',true);
select is((select points from community_leaderboard() where username='community_test_user'),20::bigint,'Only quiz and confirmed challenge awards reach the ranking');
reset role;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000002222',true);
set local role authenticated;
select is((select count(*) from public.community_entries),0::bigint,'A member cannot read other members’ submissions');
reset role;
select * from finish();
rollback;
