begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(11);
insert into auth.users(id,email) values
 ('00000000-0000-4000-8000-000000000381','editor-audit-test@example.test'),
 ('00000000-0000-4000-8000-000000000382','member-audit-test@example.test');
insert into public.user_roles(user_id,role) values ('00000000-0000-4000-8000-000000000381','admin');
insert into public.articles(id,slug,title,author_name,published_at) values
 ('00000000-0000-4000-8000-000000000381','saved-article-audit','Public article','Editor',now()),
 ('00000000-0000-4000-8000-000000000382','draft-article-audit','Draft article','Editor',null);
select ok(not has_function_privilege('anon','public.get_recorded_product_engagement()','execute'),'Product engagement audit is server-only');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000382',true);
select lives_ok($$insert into member_saved_articles(article_id) values ('00000000-0000-4000-8000-000000000381')$$,'A member saves a published article');
select throws_ok($$insert into member_saved_articles(article_id) values ('00000000-0000-4000-8000-000000000381')$$,'23505',null,'Duplicate saves are rejected');
select throws_ok($$insert into member_saved_articles(article_id) values ('00000000-0000-4000-8000-000000000382')$$,'42501',null,'A member cannot save a draft');
select throws_ok($$insert into historical_engagement_entries(subject_kind,subject_id,metric,window_start,window_end,total,evidence,reason)
values ('article','00000000-0000-4000-8000-000000000381','views','2026-01-01','2026-01-31',12,'Source receipt','Fixture import')$$,'42501',null,'Members cannot import historical totals');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000381',true);
select is((select count(*) from member_saved_articles),0::bigint,'Even an administrator cannot browse a member’s saved articles');
select lives_ok($$insert into historical_engagement_entries(subject_kind,subject_id,metric,window_start,window_end,total,evidence,reason)
values ('article','00000000-0000-4000-8000-000000000381','views','2026-01-01','2026-01-31',12,'Source receipt','Fixture import')$$,'Administrator imports a sourced historical total');
select lives_ok($$insert into historical_engagement_entries(subject_kind,subject_id,metric,window_start,window_end,total,evidence,reason,supersedes_id)
select subject_kind,subject_id,metric,window_start,window_end,13,'Updated receipt','Corrected source',id from historical_engagement_entries
where subject_id='00000000-0000-4000-8000-000000000381' and supersedes_id is null$$,'A correction is a new attributed entry');
select throws_ok($$update historical_engagement_entries set total=100$$,'42501',null,'Historical records are immutable');
select is((select count(*) from historical_engagement_entries where subject_id='00000000-0000-4000-8000-000000000381'),2::bigint,'Both historical revisions remain available');
select is((select view_count from articles where id='00000000-0000-4000-8000-000000000381'),0,'A historical import cannot inflate live view counts');
reset role;
select * from finish();
rollback;
