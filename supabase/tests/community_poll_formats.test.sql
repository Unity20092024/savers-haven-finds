begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(12);
insert into auth.users(id,email) values
 ('00000000-0000-4000-8000-000000002223','matchup-fixture@example.test');
select ok(not has_function_privilege('authenticated','public.save_community_matchup(text,text,text,text[],text[],timestamptz,uuid)','execute'),'Ordinary members cannot write matchups directly');
select ok(not has_function_privilege('anon','public.save_community_matchup(text,text,text,text[],text[],timestamptz,uuid)','execute'),'Guests cannot write matchups directly');
set local role service_role;
select throws_ok(
 $$select save_community_matchup('versus','Fixture matchup','Pick a side',array['A','B'],array['javascript:alert(1)',''])$$,
 'P0001','Enter two distinct choices with valid HTTPS image URLs','Rejects unsafe image input');
select throws_ok(
 $$select save_community_matchup('love-hate','Fixture reaction','Pick a reaction',array['A','B'],array['',''])$$,
 'P0001','Enter two distinct choices with valid HTTPS image URLs','Reaction labels have fixed semantics');
select lives_ok(
 $$select save_community_matchup('love-hate','Fixture reaction','Pick a reaction',array['Love it','Hate it'],array['',''])$$,
 'Reaction draft is valid');
select lives_ok(
 $$select save_community_matchup('versus','Fixture matchup','Pick a side',array['A','B'],array['https://example.test/a.png',''])$$,
 'Matchup draft with an optional image is valid');
select lives_ok(
 $$select save_community_matchup('versus','Fixture matchup','Pick a side',array['A','C'],array['',''],p_id => (select id from community_activities where title='Fixture matchup'))$$,
 'Changes an unpublished matchup without making a second activity');
select throws_ok(
 $$select enter_community_activity((select id from community_activities where title='Fixture matchup'),'00000000-0000-4000-8000-000000002223',2)$$,
 'P0001','This activity is closed','Draft vote is rejected');
update community_activities set published=true where title='Fixture matchup';
select is(enter_community_activity((select id from community_activities where title='Fixture matchup'),'00000000-0000-4000-8000-000000002223',2),'recorded','Existing vote path records a matchup');
select throws_ok(
 $$select enter_community_activity((select id from community_activities where title='Fixture matchup'),'00000000-0000-4000-8000-000000002223',1)$$,
 'P0001','You already participated','A second matchup vote is rejected');
select is((select r.votes from community_activity_rollup() r join community_activities a on a.id=r.activity_id where a.title='Fixture matchup' and r.choice=2),
 1::bigint,'The shared poll rollup includes a genuine matchup vote');
update community_activities set published=false where title='Fixture matchup';
select throws_ok(
 $$select save_community_matchup('versus','Fixture matchup','Pick a side',array['A','B'],array['',''],p_id => (select id from community_activities where title='Fixture matchup'))$$,
 'P0001','Only unpublished matchups without votes can be edited','Votes freeze option meaning even after unpublishing');
reset role;
select * from finish();
rollback;
