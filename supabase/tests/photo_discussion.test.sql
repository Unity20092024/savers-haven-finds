begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(16);
insert into auth.users(id,email) values
('00000000-0000-4000-8000-000000003501','photo-discussion-owner@example.test'),
('00000000-0000-4000-8000-000000003502','photo-discussion-member@example.test'),
('00000000-0000-4000-8000-000000003503','photo-discussion-moderator@example.test');
insert into public.user_roles(user_id,role) values ('00000000-0000-4000-8000-000000003503','admin');

select ok(not has_table_privilege('anon','public.photo_comments','select'),'Guests cannot query raw comment rows');
select ok(not has_table_privilege('authenticated','public.photo_reports','select'),'Members cannot read private reports directly');
select ok(not has_column_privilege('anon','public.photo_submission_terms','published_by','select'),'Only the policy wording is public');
select ok(not has_function_privilege('authenticated','public.resolve_photo_report(uuid,uuid,text)','execute'),'Moderation requires the service route');
set local role service_role;

select public.register_photo_submission('00000000-0000-4000-8000-000000003504','00000000-0000-4000-8000-000000003501',null,'Discussion fixture',1);
select throws_ok($$select public.write_photo_comment('00000000-0000-4000-8000-000000003504','00000000-0000-4000-8000-000000003502','Comment on private photo')$$,
  'P0001','This photo is unavailable','Commenting is limited to approved photos');
select public.review_photo_submission('00000000-0000-4000-8000-000000003504','00000000-0000-4000-8000-000000003503','approved','');
select lives_ok($$select public.write_photo_comment('00000000-0000-4000-8000-000000003504','00000000-0000-4000-8000-000000003502','Initial comment')$$,'A verified member can post');
select lives_ok($$select public.write_photo_comment('00000000-0000-4000-8000-000000003504','00000000-0000-4000-8000-000000003501','Direct reply',(select id from public.photo_comments where body='Initial comment'))$$,'A member can reply to a top-level comment');
select is((select comment_count from public.get_photo_discussion_counts(array['00000000-0000-4000-8000-000000003504'::uuid])),2::bigint,'Public counts are based on visible comments');
select ok(not public.change_photo_comment((select id from public.photo_comments where body='Initial comment'),'00000000-0000-4000-8000-000000003501','Illegal edit'),'Other members cannot edit a comment');
select ok(public.change_photo_comment((select id from public.photo_comments where body='Initial comment'),'00000000-0000-4000-8000-000000003502','Edited comment'),'The author can edit their visible comment');
select lives_ok($$select public.report_photo_content('00000000-0000-4000-8000-000000003504','00000000-0000-4000-8000-000000003501','Needs review',(select id from public.photo_comments where body='Edited comment'))$$,'A different member can report a comment');
select throws_ok($$select public.report_photo_content('00000000-0000-4000-8000-000000003504','00000000-0000-4000-8000-000000003501','Duplicate report',(select id from public.photo_comments where body='Edited comment'))$$,
  'P0001','You already reported this content','Duplicate open reports are prevented');
select ok(public.resolve_photo_report((select id from public.photo_reports where reason='Needs review'),'00000000-0000-4000-8000-000000003503','hide'),'A moderator can remove reported content and audit the decision');
select is((select count(*) from public.get_photo_discussion_counts(array['00000000-0000-4000-8000-000000003504'::uuid])),0::bigint,'A hidden root and its replies are absent from public counts');
select is(public.publish_photo_terms('00000000-0000-4000-8000-000000003503','A reviewed replacement policy version for the transaction test.'),2,'An administrator publishes a new policy version');
select throws_ok($$select public.register_photo_submission('00000000-0000-4000-8000-000000003505','00000000-0000-4000-8000-000000003501',null,'Outdated consent',1)$$,
  'P0001','Review the current submission terms','New submissions require current consent');
reset role;
select * from finish();
rollback;
