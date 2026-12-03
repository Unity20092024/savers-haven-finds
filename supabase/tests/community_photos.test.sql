begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select plan(12);
insert into auth.users(id,email) values
('00000000-0000-4000-8000-000000003401','photo-owner@example.test'),
('00000000-0000-4000-8000-000000003402','photo-moderator@example.test');

select ok(not (select public from storage.buckets where id='community-photos'),'The community photo bucket is private');
select ok(not has_table_privilege('anon','public.photo_submissions','select'),'Guests cannot enumerate raw submission data');
select ok(not has_table_privilege('authenticated','public.photo_submission_consent','select'),'Ordinary member sessions cannot read consent records directly');
select ok(not has_function_privilege('authenticated','public.review_photo_submission(uuid,uuid,text,text)','execute'),'The review operation requires a server role');
set local role service_role;
select throws_ok($$select public.register_photo_submission('00000000-0000-4000-8000-000000003405','00000000-0000-4000-8000-000000003401',null,'Test photo',99)$$,'P0001','Review the current submission terms','Invalid terms cannot register a photo');
select is(public.register_photo_submission('00000000-0000-4000-8000-000000003405','00000000-0000-4000-8000-000000003401',null,'Test photo',1),
 '00000000-0000-4000-8000-000000003405'::uuid,'A submission and consent are created together');
select is((select status from public.photo_submissions where id='00000000-0000-4000-8000-000000003405'),'pending','A new submission stays private');
select throws_ok($$select public.set_photo_like('00000000-0000-4000-8000-000000003405','00000000-0000-4000-8000-000000003402',true)$$,'P0001','This photo is unavailable','Pending submissions cannot accumulate public reactions');
select ok(not public.review_photo_submission('00000000-0000-4000-8000-000000003405','00000000-0000-4000-8000-000000003401','approved',''),'A submitter cannot approve their own photo');
select ok(public.review_photo_submission('00000000-0000-4000-8000-000000003405','00000000-0000-4000-8000-000000003402','approved',''),'The server can publish a photo with recorded consent');
select is(public.set_photo_like('00000000-0000-4000-8000-000000003405','00000000-0000-4000-8000-000000003402',true),1::bigint,'Only one like is recorded');
select is(public.set_photo_like('00000000-0000-4000-8000-000000003405','00000000-0000-4000-8000-000000003402',true),1::bigint,'Repeating a like keeps the count unchanged');
reset role;
select * from finish();
rollback;
