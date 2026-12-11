begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(10);

insert into auth.users(id,email) values
 ('00000000-0000-4000-8000-000000000310','article-admin-check@example.test'),
 ('00000000-0000-4000-8000-000000000311','article-member-check@example.test');
insert into user_roles(user_id,role) values ('00000000-0000-4000-8000-000000000310','admin');
insert into articles(id,slug,title,author_name,published_at) values
 ('00000000-0000-4000-8000-000000000310','article-published-test','Published fixture','Savers Haven',now()),
 ('00000000-0000-4000-8000-000000000311','article-draft-test','Draft fixture','Savers Haven',null),
 ('00000000-0000-4000-8000-000000000312','article-scheduled-test','Scheduled fixture','Savers Haven',now()+interval '1 week');

set local role anon;
select is((select count(*) from articles where slug in ('article-published-test','article-draft-test','article-scheduled-test')),1::bigint,'Public readers see a live article, but no drafts or schedules');
select ok(not has_function_privilege('anon','public.record_article_view(uuid,text)','EXECUTE'),'Guests cannot invoke the article view RPC');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000311',true);
select throws_ok($$insert into articles(slug,title,author_name) values ('unauthorized-test','Unauthorized','Member')$$,'42501',null,'Regular members cannot publish drafts');
select is((select count(*) from articles where slug='article-draft-test'),0::bigint,'Regular members cannot read drafts');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000310',true);
select lives_ok($$update articles set appearance='{"showFlame": false}' where slug='article-draft-test'$$,'Admin may save draft appearance');
select throws_ok($$update articles set slug='replacement-test' where slug='article-published-test'$$,'P0001','Published article links are permanent','Published permalinks cannot change');
select throws_ok($$update articles set view_count=100 where slug='article-published-test'$$,'42501',null,'Admin cannot write genuine view counters directly');
reset role;

set local role service_role;
select is(public.record_article_view('00000000-0000-4000-8000-000000000310',repeat('a',64)),1,'A genuine first view is recorded');
select is(public.record_article_view('00000000-0000-4000-8000-000000000310',repeat('a',64)),1,'Repeated visits from the same identifier are deduplicated within the hour');
select is(public.record_article_view('00000000-0000-4000-8000-000000000311',repeat('a',64)),null::integer,'Drafts cannot accumulate views');
reset role;
select * from finish();
rollback;
