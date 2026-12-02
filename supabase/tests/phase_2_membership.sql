BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;
SELECT plan(34);

SELECT is((select file_size_limit from storage.buckets where id='member-avatars'),2000000::bigint,'Avatar uploads are limited to 2 MB');
SELECT is((select allowed_mime_types from storage.buckets where id='member-avatars'),ARRAY['image/jpeg','image/png','image/webp'],'Avatar uploads are restricted to raster image types');

INSERT INTO auth.users (id, email) VALUES
  ('00000000-0000-4000-8000-000000000201', 'alice-phase-two@example.test'),
  ('00000000-0000-4000-8000-000000000202', 'bob-phase-two@example.test'),
  ('00000000-0000-4000-8000-000000000203', 'moderator-phase-two@example.test');
INSERT INTO public.member_moderators VALUES ('00000000-0000-4000-8000-000000000203');
INSERT INTO public.categories(id,name,slug) VALUES ('00000000-0000-4000-8000-000000000201','Phase 2 fixture','p2-test-no-repeat');
INSERT INTO public.products(id,category_id,title,slug,short_description,full_description,price_display,merchant_name,affiliate_url,primary_image_url,is_published)
SELECT p.id,'00000000-0000-4000-8000-000000000201','Phase 2 fixture',p.slug,'Short description','Full description','$10','Retailer','https://example.test/deal','asset:mech-keyboard',p.published
FROM (VALUES
  ('00000000-0000-4000-8000-000000000201'::uuid,'p2-live-one',true),
  ('00000000-0000-4000-8000-000000000202'::uuid,'p2-live-two',true),
  ('00000000-0000-4000-8000-000000000203'::uuid,'p2-draft-one',false)
) p(id,slug,published);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000201',true);
SELECT lives_ok($$insert into member_profiles(id,username,display_name) values (auth.uid(),'alice2','Alice')$$,'Members create their own profile');
SELECT throws_ok($$insert into member_profiles(id,username,display_name) values ('00000000-0000-4000-8000-000000000202','nobody','Nobody')$$,'42501',null,'Members cannot create someone else’s profile');
SELECT throws_ok($$update member_profiles set avatar_path='another/avatar.png' where id=auth.uid()$$,'23514',null,'Profile cannot point to another member’s avatar');
SELECT throws_ok($$insert into member_moderators values (auth.uid())$$,'42501',null,'Members cannot assign moderator roles');
SELECT lives_ok($$insert into member_collections(name) values ('Wishlist')$$,'Members can create a list');
SELECT lives_ok($$insert into member_saved_products(product_id) values ('00000000-0000-4000-8000-000000000201')$$,'Members can save favorites');
SELECT throws_ok($$insert into member_saved_products(product_id) values ('00000000-0000-4000-8000-000000000201')$$,'23505',null,'Duplicate favorites are rejected');
SELECT throws_ok($$insert into member_saved_products(product_id) values ('00000000-0000-4000-8000-000000000203')$$,'42501',null,'Draft products cannot be saved');
SELECT lives_ok($$insert into product_comments(product_id,body) values ('00000000-0000-4000-8000-000000000201','Alice root')$$,'Members can comment on published products');
SELECT throws_ok($$insert into comment_reports(comment_id,reason) select id,'spam' from product_comments where body='Alice root'$$,'42501',null,'Members cannot report their own comment');
SELECT lives_ok($$insert into deal_submissions(title,url,note) values ('Alice offer','https://example.test/deal','For review')$$,'Members submit a deal for review');
SELECT throws_ok($$update deal_submissions set status='approved'$$,'42501',null,'Members cannot approve their own submissions');
SELECT lives_ok($$select cast_member_product_vote('00000000-0000-4000-8000-000000000201','up')$$,'Members cast votes for their own identity');
SELECT is((select count(*) from member_vote_history()),1::bigint,'Member history shows their vote');

SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000202',true);
SELECT lives_ok($$insert into member_profiles(id,username,display_name) values (auth.uid(),'bob22','Bob')$$,'Second member creates a profile');
SELECT is((select count(*) from member_collections),0::bigint,'Another member’s collections are private');
SELECT is((select count(*) from member_saved_products),0::bigint,'Another member’s favorites are private');
SELECT is((select count(*) from deal_submissions),0::bigint,'Another member’s submission is private');
SELECT is((select count(*) from member_vote_history()),0::bigint,'Another member’s votes are private');
SELECT lives_ok($$insert into product_comments(product_id,parent_id,body)
select product_id,id,'Bob reply' from product_comments where body='Alice root'$$,'Members may reply on the same product');
SELECT throws_ok($$insert into product_comments(product_id,parent_id,body)
select '00000000-0000-4000-8000-000000000202',id,'Wrong product' from product_comments where body='Alice root'$$,'P0001',null,'Cross-product replies are rejected');
SELECT lives_ok($$insert into comment_reactions(comment_id,reaction) select id,'like' from product_comments where body='Alice root'$$,'Members can like comments');
SELECT is((select total from community_reaction_counts('00000000-0000-4000-8000-000000000201') where reaction='like'),1,'Public likes come from stored reactions');
SELECT lives_ok($$insert into comment_reports(comment_id,reason) select id,'spam' from product_comments where body='Alice root'$$,'Members can report another member’s comment');
SELECT throws_ok($$select moderate_community('comment',id,'hidden') from product_comments where body='Alice root'$$,'42501',null,'Regular members cannot moderate');
SELECT throws_ok($$select delete_member_comment(id) from product_comments where body='Alice root'$$,'42501',null,'Members cannot delete other members’ comments');
SELECT throws_ok($$
  insert into product_comments(product_id,body)
  select '00000000-0000-4000-8000-000000000201','Flood '||index from generate_series(1,12) as index
$$,'P0001','Too many requests. Try again later.','Multi-row activity enforces the comment rate limit');

SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000203',true);
SELECT lives_ok($$select moderate_community('comment',id,'hidden') from product_comments where body='Alice root'$$,'An assigned moderator can hide comments');
SELECT lives_ok($$select moderate_community('submission',id,'approved') from deal_submissions where title='Alice offer'$$,'An assigned moderator can approve submitted deals');

RESET ROLE;
SELECT set_config('request.jwt.claim.sub','',true);
SET LOCAL ROLE anon;
SELECT is((select count(*) from product_comments where body='Alice root'),0::bigint,'Hidden comments are absent from anonymous reads');
SELECT throws_ok($$select * from comment_reports$$,'42501',null,'Guests cannot read the report queue');

RESET ROLE;
SET LOCAL ROLE service_role;
SELECT throws_ok($$select cast_product_vote('00000000-0000-4000-8000-000000000201','member:00000000-0000-4000-8000-000000000201','up')$$,'42501',null,'Legacy guest vote endpoint cannot impersonate a member');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
