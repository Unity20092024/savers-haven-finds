begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(5);

select ok(not has_function_privilege('authenticated',
  'public.save_community_matchup(text,text,text,text[],text[],timestamptz,uuid)','execute'),
  'Members cannot write matchup drafts directly');

set local role service_role;
select lives_ok(
 $$select save_community_matchup('either-or', 'Visual test', 'Pick a side', array['One','Two'],
     array['storage:products/article-media/12345678-1234-1234-1234-123456789012.jpg',''])$$,
 'OR drafts accept a private stored image');
select is((select poll_format from community_activities where title='Visual test'),
  'either-or', 'OR format is persisted');
select throws_ok(
 $$select save_community_matchup('versus', 'Invalid test', 'Pick a side', array['One','Two'],
     array['storage:products/article-media/../../private.jpg',''])$$,
 'P0001', 'Enter two distinct choices with valid HTTPS image URLs', 'Reject traversal in image references');
select throws_ok(
 $$insert into community_activities(kind,title,prompt,options,option_images)
   values('poll','Missing format','Pick a side',array['One','Two'],array['https://example.test/a.jpg',''])$$,
 '23514', null, 'Plain polls cannot store image choices through the matchup field');
reset role;

select * from finish();
rollback;
