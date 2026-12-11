insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('community-photos','community-photos',false,2097152,array['image/jpeg'])
on conflict (id) do nothing;

create table public.photo_submission_terms (
  version integer primary key check (version > 0),
  body text not null check (char_length(body) between 40 and 4000),
  created_at timestamptz not null default now()
);
alter table public.photo_submission_terms enable row level security;
revoke all on public.photo_submission_terms from public, anon, authenticated;
grant select on public.photo_submission_terms to anon, authenticated;
grant select,insert on public.photo_submission_terms to service_role;
create policy photo_terms_read on public.photo_submission_terms for select using (true);
insert into public.photo_submission_terms(version,body) values (1,
  'By submitting your photo, you confirm you own it or have permission to share it. You give Savers Haven permission to display this photo, your display name and caption on Savers Haven while the submission remains published. You keep ownership of your photo. Do not submit private information, inappropriate material, or content you lack permission to share. Submissions are reviewed before publication. You may request removal at any time.');

create table public.photo_submissions (
  id uuid primary key,
  member_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  object_path text not null unique check (object_path ~ '^[0-9a-f-]{36}\.jpg$'),
  caption text not null check (char_length(caption) <= 300),
  status text not null default 'pending' check (status in ('pending','approved','rejected','removed')),
  reason text check (reason is null or char_length(reason) <= 300),
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  published_at timestamptz,
  unique(id, member_id)
);
create index photo_submissions_public_idx on public.photo_submissions(featured desc,published_at desc) where status='approved';
create index photo_submissions_member_idx on public.photo_submissions(member_id, created_at desc);
create index photo_submissions_pending_idx on public.photo_submissions(created_at) where status='pending';
alter table public.photo_submissions enable row level security;
revoke all on public.photo_submissions from public, anon, authenticated;
grant all on public.photo_submissions to service_role;

create table public.photo_submission_consent (
  submission_id uuid primary key,
  member_id uuid not null,
  policy_version integer not null references public.photo_submission_terms(version),
  accepted_at timestamptz not null default now(),
  foreign key (submission_id, member_id) references public.photo_submissions(id,member_id) on delete cascade
);
alter table public.photo_submission_consent enable row level security;
revoke all on public.photo_submission_consent from public, anon, authenticated;
grant select,insert on public.photo_submission_consent to service_role;

create table public.photo_moderation_log (
  id bigint generated always as identity primary key,
  submission_id uuid not null references public.photo_submissions(id) on delete cascade,
  reviewer_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('approved','rejected','removed','featured','unfeatured')),
  reason text,
  reviewed_at timestamptz not null default now()
);
alter table public.photo_moderation_log enable row level security;
revoke all on public.photo_moderation_log from public, anon, authenticated;
grant select,insert on public.photo_moderation_log to service_role;

create table public.photo_likes (
  submission_id uuid not null references public.photo_submissions(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (submission_id,member_id)
);
create index photo_likes_member_idx on public.photo_likes(member_id,created_at desc);
alter table public.photo_likes enable row level security;
revoke all on public.photo_likes from public, anon, authenticated;
grant all on public.photo_likes to service_role;

create function public.register_photo_submission(
  p_id uuid, p_member uuid, p_category uuid, p_caption text, p_policy integer
) returns uuid language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('photo-submit:' || p_member::text,0));
  if p_policy is distinct from (select max(version) from public.photo_submission_terms) then
    raise exception 'Review the current submission terms';
  end if;
  if (select count(*) from public.photo_submissions where member_id=p_member and created_at>now()-interval '1 day') >= 3 then
    raise exception 'You can submit up to three photos per day';
  end if;
  insert into public.photo_submissions(id,member_id,category_id,object_path,caption)
    values(p_id,p_member,p_category,p_id::text || '.jpg',p_caption);
  insert into public.photo_submission_consent(submission_id,member_id,policy_version) values(p_id,p_member,p_policy);
  return p_id;
end;
$$;

create function public.review_photo_submission(
  p_id uuid, p_reviewer uuid, p_action text, p_reason text
) returns boolean language plpgsql set search_path = '' as $$
declare affected uuid;
begin
  if p_action not in ('approved','rejected','removed','featured','unfeatured') then return false; end if;
  if p_action='rejected' and length(btrim(coalesce(p_reason,''))) < 3 then raise exception 'Enter a rejection reason'; end if;
  update public.photo_submissions set
    status=case when p_action in ('featured','unfeatured') then status else p_action end,
    reason=case when p_action in ('rejected','removed') then nullif(btrim(p_reason),'') else reason end,
    featured=case when p_action='featured' then true when p_action in ('removed','unfeatured') then false else featured end,
    published_at=case when p_action='approved' then now() else published_at end
  where id=p_id and member_id<>p_reviewer
    and ((p_action in ('approved','rejected') and status='pending'
      and exists(select 1 from public.photo_submission_consent where submission_id=p_id))
      or (p_action in ('removed','featured','unfeatured') and status='approved'))
  returning id into affected;
  if affected is null then return false; end if;
  insert into public.photo_moderation_log(submission_id,reviewer_id,action,reason)
    values(affected,p_reviewer,p_action,nullif(btrim(p_reason),''));
  return true;
end;
$$;

create function public.set_photo_like(p_id uuid,p_member uuid,p_liked boolean)
returns bigint language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('photo-like:' || p_member::text,0));
  perform 1 from public.photo_submissions where id=p_id and status='approved' for share;
  if not found then raise exception 'This photo is unavailable'; end if;
  if p_liked then
    if (select count(*) from public.photo_likes where member_id=p_member and created_at>now()-interval '1 hour') >= 60 then
      raise exception 'Please try again later';
    end if;
    insert into public.photo_likes(submission_id,member_id) values(p_id,p_member) on conflict do nothing;
  else
    delete from public.photo_likes where submission_id=p_id and member_id=p_member;
  end if;
  return (select count(*) from public.photo_likes where submission_id=p_id);
end;
$$;

revoke all on function public.register_photo_submission(uuid,uuid,uuid,text,integer),
public.review_photo_submission(uuid,uuid,text,text), public.set_photo_like(uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function public.register_photo_submission(uuid,uuid,uuid,text,integer),
public.review_photo_submission(uuid,uuid,text,text), public.set_photo_like(uuid,uuid,boolean) to service_role;
