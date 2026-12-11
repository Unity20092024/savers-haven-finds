begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(17);
insert into auth.users(id,email) values
 ('00000000-0000-4000-8000-000000004101','affiliate-admin@example.test'),
 ('00000000-0000-4000-8000-000000004102','affiliate-member@example.test');
insert into public.user_roles(user_id,role) values ('00000000-0000-4000-8000-000000004101','admin');
insert into public.retailers(id,name,slug) values
 ('00000000-0000-4000-8000-000000004103','Report Fixture','report-fixture'),
 ('00000000-0000-4000-8000-000000004104','Other Fixture','other-fixture');
insert into public.categories(id,name,slug) values ('00000000-0000-4000-8000-000000004105','Partner Fixture','partner-fixture');
select is((select count(*) from public.affiliate_networks where approval='approved' and approval_source like 'Owner confirmed%' and name in ('Amazon Associates','Rakuten Advertising','Impact.com','Lasso')),4::bigint,'Four owner-confirmed platforms are registered');
select is((select count(*) from public.affiliate_programs where network_id=(select id from public.affiliate_networks where name='Lasso')),0::bigint,'Platform registration creates no advertiser approvals');
select ok(not has_table_privilege('anon','public.affiliate_programs','select'),'Guests cannot read private program data');
select ok(not has_function_privilege('authenticated','public.import_affiliate_conversions(uuid,uuid,text,jsonb)','execute'),'Browser sessions cannot bypass report validation');

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000004101',true);
set local role authenticated;
select lives_ok($$insert into public.affiliate_programs(id,retailer_id,network_id,name)
values('00000000-0000-4000-8000-000000004106','00000000-0000-4000-8000-000000004103',
(select id from public.affiliate_networks where name='Rakuten Advertising'),'Network program')$$,'Administrator can add an advertiser program');
select lives_ok($$insert into public.affiliate_programs(id,retailer_id,name)
values('00000000-0000-4000-8000-000000004107','00000000-0000-4000-8000-000000004104','Independent program')$$,'Direct programs can be stored independently');
select is((select approval from public.affiliate_programs where id='00000000-0000-4000-8000-000000004106'),'unknown','New advertiser approval status defaults to unknown');
reset role;
insert into public.products(id,slug,category_id,retailer_id,affiliate_program_id,title,short_description,full_description,price_display,merchant_name,affiliate_url,primary_image_url,is_published)
values('00000000-0000-4000-8000-000000004108','affiliate-attribution-fixture','00000000-0000-4000-8000-000000004105',
 '00000000-0000-4000-8000-000000004103','00000000-0000-4000-8000-000000004106','Attribution fixture','Short description','Full description','$20','Report Fixture','https://example.com/product?tag=fixture&subid=01','asset:power-bank',true);
insert into public.product_retailer_offers(id,product_id,retailer_id,affiliate_program_id,affiliate_url)
 values('00000000-0000-4000-8000-000000004109','00000000-0000-4000-8000-000000004108','00000000-0000-4000-8000-000000004104',
 '00000000-0000-4000-8000-000000004107','https://example.com/alternate?ref=fixture');

set local role service_role;
select is((select affiliate_url from public.record_product_click('affiliate-attribution-fixture',null,'affiliate-fixture')),'https://example.com/product?tag=fixture&subid=01','Primary affiliate URL and tracking parameters are preserved');
select is((select affiliate_url from public.record_product_offer_click('affiliate-attribution-fixture','00000000-0000-4000-8000-000000004109',null,'affiliate-fixture')),'https://example.com/alternate?ref=fixture','Alternate offer link and parameters are preserved');
select is((select affiliate_program_id from public.product_clicks where offer_id='00000000-0000-4000-8000-000000004109'),'00000000-0000-4000-8000-000000004107'::uuid,'An offer click stores its direct program');
select is((select n.name from public.product_clicks c join public.affiliate_networks n on n.id=c.affiliate_network_id
 where c.product_id='00000000-0000-4000-8000-000000004108' and c.offer_id is null),'Rakuten Advertising','A primary click snapshots the network');
update public.affiliate_programs set network_id=(select id from public.affiliate_networks where name='Impact.com')
 where id='00000000-0000-4000-8000-000000004106';
select is((select n.name from public.product_clicks c join public.affiliate_networks n on n.id=c.affiliate_network_id
 where c.product_id='00000000-0000-4000-8000-000000004108' and c.offer_id is null),'Rakuten Advertising','Changing a program does not relabel historical clicks');
select is(public.import_affiliate_conversions('00000000-0000-4000-8000-000000004106','00000000-0000-4000-8000-000000004101','Fixture network export',
 '[{"external_id":"fixture-01","occurred_on":"2026-12-04","currency":"USD","commission":"1.2345","status":"confirmed"}]'::jsonb),1,'A verified report can be imported');
select is(public.import_affiliate_conversions('00000000-0000-4000-8000-000000004106','00000000-0000-4000-8000-000000004101','Fixture network export',
 '[{"external_id":"fixture-01","occurred_on":"2026-12-04","currency":"USD","commission":"1.2345","status":"confirmed"}]'::jsonb),0,'Reimport is idempotent');
reset role;
set local role authenticated;
select is((select clicks from public.get_affiliate_click_totals(current_date,current_date,'product')
 where group_id='00000000-0000-4000-8000-000000004108'),2::bigint,'Admins see actual clicks within the UTC date range');
reset role;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000004102',true);
set local role authenticated;
select is((select count(*) from public.affiliate_conversion_reports),0::bigint,'Non-administrators cannot view imported commission data');
reset role;
update public.products set retailer_id='00000000-0000-4000-8000-000000004104' where id='00000000-0000-4000-8000-000000004108';
select is((select affiliate_program_id from public.products where id='00000000-0000-4000-8000-000000004108'),null::uuid,'Legacy retailer edits clear stale program associations');
select * from finish();
rollback;
