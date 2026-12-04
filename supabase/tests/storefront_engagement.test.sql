begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(12);

insert into public.categories (id,name,slug)
values ('00000000-0000-4000-8000-000000000299','Ranking fixture','ranking-fixture');
insert into public.products(id,category_id,title,slug,short_description,full_description,price_display,merchant_name,affiliate_url,primary_image_url,is_published,thumbs_up)
select id,'00000000-0000-4000-8000-000000000299','Ranking fixture',slug,'Short','Full','$10','Test','https://example.test/deal','asset:mech-keyboard',published,999
from (values
 ('00000000-0000-4000-8000-000000000298'::uuid,'ranking-live',true),
 ('00000000-0000-4000-8000-000000000299'::uuid,'ranking-draft',false),
 ('00000000-0000-4000-8000-000000000300'::uuid,'ranking-no-vote',true)
) p(id,slug,published);
insert into public.product_votes (product_id,voter_key,vote_type,created_at) values
 ('00000000-0000-4000-8000-000000000298','older-real-vote','up',now()-interval '8 days'),
 ('00000000-0000-4000-8000-000000000298','newer-real-vote','up',now()-interval '1 day'),
 ('00000000-0000-4000-8000-000000000299','draft-real-vote','up',now()-interval '1 day');
insert into public.product_views(product_id,voter_key,viewed_at) values
 ('00000000-0000-4000-8000-000000000298','same-browser',now()-interval '1 day'),
 ('00000000-0000-4000-8000-000000000298','same-browser',now()-interval '2 days');

select ok(not has_function_privilege('anon','public.get_recent_product_engagement(integer)','EXECUTE'),'Ranking RPC is server-only');
select ok(not has_function_privilege('authenticated','public.cast_guest_storefront_vote(uuid,text,text,text)','EXECUTE'),'Member tokens cannot call guest mutations directly');

set local role service_role;
select results_eq(
 $$select upvotes,downvotes,views from public.get_recent_product_engagement(7) where product_id='00000000-0000-4000-8000-000000000298'$$,
 $$values (1,0,1)$$,'Recent activity excludes old votes and counts a viewer only once');
select is((select upvotes from public.get_recent_product_engagement(14) where product_id='00000000-0000-4000-8000-000000000298'),2,'A longer window includes the genuine older vote');
select is((select count(*) from public.get_recent_product_engagement(7) where product_id in ('00000000-0000-4000-8000-000000000299','00000000-0000-4000-8000-000000000300')),0::bigint,'Drafts and fake imported counters are absent');
select results_eq(
 $$select * from public.cast_guest_storefront_vote('00000000-0000-4000-8000-000000000298','older-real-vote','down')$$,
 $$values (1,1,'down'::text)$$,'Switching a vote returns genuine totals');
select is((select downvotes from public.get_recent_product_engagement(7) where product_id='00000000-0000-4000-8000-000000000298'),1,'A changed vote reenters the recent window');
select results_eq(
 $$select * from public.cast_guest_storefront_vote('00000000-0000-4000-8000-000000000298','older-real-vote','down')$$,
 $$values (1,0,null::text)$$,'Pressing the same vote removes it');
select is((select count(*) from public.product_votes where voter_key='older-real-vote'),0::bigint,'A removed vote cannot inflate counts');
select throws_ok(
 $$select public.cast_guest_storefront_vote('00000000-0000-4000-8000-000000000298','member:sample-id','up')$$,
 '22023',null,'Member keys cannot be supplied as guest votes');
reset role;
insert into community_private.guest_vote_rate values (md5('rate-fixture'),now(),30), ('network:'||repeat('a',64),now(),80);
set local role service_role;
select throws_ok(
 $$select public.cast_guest_storefront_vote('00000000-0000-4000-8000-000000000298','rate-fixture','up')$$,
 'P0001','Vote rate exceeded. Try again later.','A persisted rate limit rejects bursts');
select throws_ok(
 $$select public.cast_guest_storefront_vote('00000000-0000-4000-8000-000000000298','unrelated-browser','up',repeat('a',64))$$,
 'P0001','Vote rate exceeded. Try again later.','A network cap limits rapid rotation of guest keys');
reset role;

select * from finish();
rollback;
