begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(19);

select ok(not has_function_privilege('anon','public.admin_seo_catalog(text,text,text,text,text,text,integer,integer)','execute'), 'Guests cannot query the admin catalog');
select ok(not has_function_privilege('authenticated','public.admin_seo_catalog(text,text,text,text,text,text,integer,integer)','execute'), 'Members cannot query the admin catalog directly');
select ok(not has_function_privilege('authenticated','public.admin_save_product_seo(uuid,text,jsonb,text,jsonb)','execute'), 'Members cannot write product SEO through the RPC');

insert into public.categories(id,name,slug) values ('f2000000-0000-4000-8000-000000000001','SEO benchmark','seo-benchmark');
prepare seed_seo(integer,integer) as
insert into public.products(category_id,slug,title,short_description,full_description,price_display,merchant_name,affiliate_url,primary_image_url,is_published)
select 'f2000000-0000-4000-8000-000000000001', 'seo-benchmark-'||n, 'SEO benchmark '||lpad(n::text,5,'0'),
  'Synthetic product for performance tests.', 'Synthetic product for performance tests.',
  '$12','Fixture','https://example.test/offer','asset:mech-keyboard',n % 2 = 0
from generate_series($1,$2) n;
execute seed_seo(1,1000);

select is((public.admin_seo_catalog('product','SEO benchmark','','','', 'title',1,10)->>'total')::int, 1000, '1,000 matching records returned as an exact count');
select is(jsonb_array_length(public.admin_seo_catalog('product','SEO benchmark','','','', 'title',1,10)->'rows'),10,'Only 10 matching records cross the API boundary');
execute seed_seo(1001,10000);
analyze public.products;

select is((public.admin_seo_catalog('product','SEO benchmark','','','', 'title',1,25)->>'total')::int,10000,'10,000 matching records returned as an exact count');
select is(jsonb_array_length(public.admin_seo_catalog('product','SEO benchmark','','','', 'title',200,50)->'rows'),50,'Deep page returns only the requested 50 records');
select is((public.admin_seo_catalog('product','SEO benchmark','','','', 'title',2,50)#>>'{rows,0,slug}'),'seo-benchmark-51','Pagination sorts deterministically across tied dates');
select is((public.admin_seo_catalog('product','','published','f2000000-0000-4000-8000-000000000001','', 'title',1,25)->>'total')::int,5000,'Category and publication filters compose');
select is((public.admin_seo_catalog('product','seo-benchmark-9999','draft','','', 'title',1,25)->>'total')::int,1,'Search includes slug and applies draft filter');
select is((public.admin_seo_catalog('product',(select id::text from public.products where slug='seo-benchmark-9999'),'','','', 'title',1,25)->>'total')::int,1,'Exact ID resolves one product');
select is((public.admin_seo_catalog('product','%','','f2000000-0000-4000-8000-000000000001','', 'title',1,25)->>'total')::int,0,'Percent in search input is literal');

select lives_ok($$select public.admin_save_product_seo(
  (select id from public.products where slug='seo-benchmark-9999'), 'seo-benchmark-draft',
  '{"seoTitle":"Fixture SEO", "seoDescription":"Fixture description", "image":"https://example.test/a.jpg", "secondaryKeywords":"needle-orion"}',
  'seo-benchmark-9999', '{}')$$,'Saving SEO and changing a never-published slug is atomic');
select is((public.admin_seo_catalog('product','needle-orion','','','complete', 'title',1,25)#>>'{rows,0,slug}'),
  'seo-benchmark-draft','SEO keywords and completeness filter match the saved product');
select throws_ok($$select public.admin_save_product_seo(
  (select id from public.products where slug='seo-benchmark-draft'),'seo-benchmark-new','{}',
  'seo-benchmark-draft','{}')$$,'P0001','SEO changed since opening the editor. Reload before saving.','Stale saves cannot overwrite SEO');
update public.products set is_published = false where slug='seo-benchmark-2';
select throws_ok($$update public.products set slug='changed-published-slug' where slug='seo-benchmark-2'$$,
  'P0001','Published product links are permanent','An unpublished product retains its previously published URL');

insert into public.community_activities(kind, title, prompt, options, seo_slug, social_metadata)
values ('poll','Fixture SEO community poll','Choose an option',array['A','B'],'fixture-seo-poll','{"focusKeyword":"needle-community"}');
select is((public.admin_seo_catalog('poll','needle-community','draft','','','title',1,25)#>>'{rows,0,slug}'),
  'fixture-seo-poll','Community metadata search indexes saveable keywords and draft slugs');
update public.community_activities set published = true where seo_slug='fixture-seo-poll';
select throws_ok($$update public.community_activities set seo_slug='changed-poll-url' where seo_slug='fixture-seo-poll'$$,
  'P0001','Published activity links are permanent','Published community slugs cannot be changed');
select ok(exists(select from pg_indexes where schemaname='public' and indexname='seo_product_search_idx'), 'Product SEO search has a trigram index');
select * from finish();
rollback;
