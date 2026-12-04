begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(9);

insert into auth.users(id,email) values ('00000000-0000-4000-8000-000000003301','alternate-offers-admin@example.test');
insert into public.user_roles(user_id,role) values ('00000000-0000-4000-8000-000000003301','admin');
insert into public.retailers(id,name,slug,website_url,is_active) values
 ('00000000-0000-4000-8000-000000003302','Offer fixture retailer','offer-fixture-retailer','https://example.com',true);
insert into public.categories(id,name,slug) values ('00000000-0000-4000-8000-000000003303','Offer Test','offer-fixture-category');
insert into public.products(id,slug,category_id,title,short_description,full_description,price_display,merchant_name,affiliate_url,primary_image_url,is_published) values
 ('00000000-0000-4000-8000-000000003304','affiliate-offer-fixture','00000000-0000-4000-8000-000000003303','Affiliate fixture','Product summary','Full product description','$20','Fixture store','https://example.com/primary','asset:power-bank',true);
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000003301',true);
set local role authenticated;
select lives_ok($$insert into public.product_retailer_offers(id, product_id, retailer_id, affiliate_url)
 values ('00000000-0000-4000-8000-000000003305','00000000-0000-4000-8000-000000003304',
 '00000000-0000-4000-8000-000000003302','https://example.com/alternate')$$,'An administrator can add an alternate offer');
reset role;
select ok(not has_table_privilege('anon','public.product_retailer_offers','select'),'Anonymous clients cannot enumerate raw links');
select ok(not has_function_privilege('authenticated','public.record_product_offer_click(text,uuid,text,text)','execute'),'Browser sessions cannot write analytics directly');
set local role service_role;
select is((select affiliate_url from public.record_product_offer_click('affiliate-offer-fixture','00000000-0000-4000-8000-000000003305',null,'test')),'https://example.com/alternate','The server returns the tracked alternate destination');
select is((select count(*) from public.record_product_offer_click('unrelated-product','00000000-0000-4000-8000-000000003305')),0::bigint,'An offer cannot be used with another product');
select is((select affiliate_url from public.record_product_click('affiliate-offer-fixture',null,'test')),'https://example.com/primary','The existing primary destination still works');
update public.product_retailer_offers set is_active=false where id='00000000-0000-4000-8000-000000003305';
select is((select count(*) from public.record_product_offer_click('affiliate-offer-fixture','00000000-0000-4000-8000-000000003305')),0::bigint,'Disabled offers do not register clicks');
reset role;
set local role authenticated;
select is((select alternate_clicks from public.affiliate_click_summary() where retailer_id='00000000-0000-4000-8000-000000003302'),1::bigint,'The administrator sees a genuine retailer-level click total');
reset role;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000003306',true);
set local role authenticated;
select is((select count(*) from public.affiliate_click_summary()),0::bigint,'Ordinary members cannot read affiliate analytics');
reset role;
select * from finish();
rollback;
