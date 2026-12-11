create table public.photo_comments (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.photo_submissions(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  parent_id uuid,
  body text not null check (length(btrim(body)) between 1 and 1000),
  status text not null default 'visible' check (status in ('visible','hidden','removed')),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  unique (id, submission_id),
  foreign key (parent_id, submission_id) references public.photo_comments(id,submission_id) on delete cascade
);
create index photo_comments_submission_idx on public.photo_comments(submission_id,created_at);
create index photo_comments_member_idx on public.photo_comments(member_id,created_at desc);
create index photo_comments_parent_idx on public.photo_comments(parent_id) where parent_id is not null;

create table public.photo_reports (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.photo_submissions(id) on delete cascade,
  comment_id uuid,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (length(btrim(reason)) between 3 and 300),
  status text not null default 'open' check (status in ('open','dismissed','resolved')),
  created_at timestamptz not null default now(),
  foreign key (comment_id,submission_id) references public.photo_comments(id,submission_id) on delete cascade
);
create unique index photo_reports_photo_once on public.photo_reports(reporter_id,submission_id) where comment_id is null and status='open';
create unique index photo_reports_comment_once on public.photo_reports(reporter_id,comment_id) where comment_id is not null and status='open';
create index photo_reports_open_idx on public.photo_reports(created_at) where status='open';
create index photo_reports_reporter_idx on public.photo_reports(reporter_id,created_at desc);
create index photo_reports_submission_idx on public.photo_reports(submission_id);
create index photo_reports_comment_idx on public.photo_reports(comment_id) where comment_id is not null;

create table public.photo_discussion_audit (
  id bigint generated always as identity primary key,
  report_id uuid not null references public.photo_reports(id) on delete cascade,
  moderator_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('dismiss','hide')),
  created_at timestamptz not null default now()
);
create index photo_discussion_audit_report_idx on public.photo_discussion_audit(report_id);

alter table public.photo_submission_terms add column published_by uuid references auth.users(id) on delete set null;

alter table public.photo_comments enable row level security;
alter table public.photo_reports enable row level security;
alter table public.photo_discussion_audit enable row level security;
revoke all on public.photo_comments, public.photo_reports, public.photo_discussion_audit from public,anon,authenticated;
grant select,insert,update on public.photo_comments, public.photo_reports to service_role;
grant select,insert on public.photo_discussion_audit to service_role;
grant usage on sequence public.photo_discussion_audit_id_seq to service_role;
grant usage on sequence public.photo_moderation_log_id_seq to service_role;

create function public.write_photo_comment(p_photo uuid,p_member uuid,p_body text,p_parent uuid default null)
returns uuid language plpgsql set search_path='' as $$
declare new_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('photo-comment:' || p_member::text,0));
  perform 1 from public.photo_submissions where id=p_photo and status='approved' for share;
  if not found then raise exception 'This photo is unavailable'; end if;
  if p_parent is not null then
    perform 1 from public.photo_comments where id=p_parent and submission_id=p_photo
      and status='visible' and parent_id is null for share;
    if not found then raise exception 'This comment cannot receive replies'; end if;
  end if;
  if (select count(*) from public.photo_comments where member_id=p_member and created_at>now()-interval '1 hour') >= 20 then
    raise exception 'Please try again later';
  end if;
  insert into public.photo_comments(submission_id,member_id,body,parent_id)
    values(p_photo,p_member,btrim(p_body),p_parent) returning id into new_id;
  return new_id;
end;
$$;

create function public.change_photo_comment(p_comment uuid,p_member uuid,p_body text default null)
returns boolean language sql set search_path='' as $$
  with changed as (
    update public.photo_comments c set
      body=case when p_body is null then '[removed]' else btrim(p_body) end,
      status=case when p_body is null then 'removed' else c.status end,
      edited_at=now()
    from public.photo_submissions p
    where c.id=p_comment and c.member_id=p_member and c.status='visible'
      and p.id=c.submission_id and p.status='approved'
    returning c.id
  ) select exists(select 1 from changed);
$$;

create function public.report_photo_content(p_photo uuid,p_member uuid,p_reason text,p_comment uuid default null)
returns uuid language plpgsql set search_path='' as $$
declare report_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('photo-report:' || p_member::text,0));
  perform 1 from public.photo_submissions where id=p_photo and status='approved'
    and (p_comment is not null or member_id<>p_member) for share;
  if not found then raise exception 'This content cannot be reported'; end if;
  if p_comment is not null then
    perform 1 from public.photo_comments where id=p_comment and submission_id=p_photo
      and status='visible' and member_id<>p_member for share;
    if not found then raise exception 'This content cannot be reported'; end if;
  end if;
  if (select count(*) from public.photo_reports where reporter_id=p_member and created_at>now()-interval '1 day') >= 10 then
    raise exception 'You can submit up to ten reports per day';
  end if;
  insert into public.photo_reports(submission_id,reporter_id,reason,comment_id)
    values(p_photo,p_member,btrim(p_reason),p_comment) on conflict do nothing returning id into report_id;
  if report_id is null then raise exception 'You already reported this content'; end if;
  return report_id;
end;
$$;

create function public.resolve_photo_report(p_report uuid,p_moderator uuid,p_action text)
returns boolean language plpgsql set search_path='' as $$
declare report public.photo_reports%rowtype;
begin
  if p_action not in ('dismiss','hide') then return false; end if;
  select * into report from public.photo_reports where id=p_report and status='open'
    and reporter_id<>p_moderator for update;
  if not found then return false; end if;

  if p_action='hide' then
    if report.comment_id is null then
      update public.photo_submissions set status='removed',featured=false
        where id=report.submission_id and status='approved' and member_id<>p_moderator;
      if not found then return false; end if;
      insert into public.photo_moderation_log(submission_id,reviewer_id,action,reason)
        values(report.submission_id,p_moderator,'removed','Removed following a report');
    else
      update public.photo_comments set status='hidden'
        where id=report.comment_id and status='visible' and member_id<>p_moderator;
      if not found then return false; end if;
    end if;
  end if;
  update public.photo_reports set status=case when p_action='hide' then 'resolved' else 'dismissed' end
    where id=p_report;
  insert into public.photo_discussion_audit(report_id,moderator_id,action)
    values(p_report,p_moderator,p_action);
  return true;
end;
$$;

create function public.publish_photo_terms(p_admin uuid,p_body text)
returns integer language plpgsql set search_path='' as $$
declare next_version integer;
begin
  if not exists(select 1 from public.user_roles where user_id=p_admin and role='admin') then
    raise exception 'Administrator access required';
  end if;
  perform pg_advisory_xact_lock(641037782);
  select coalesce(max(version),0)+1 into next_version from public.photo_submission_terms;
  insert into public.photo_submission_terms(version,body,published_by) values(next_version,btrim(p_body),p_admin);
  return next_version;
end;
$$;

create function community_private.verify_latest_photo_terms()
returns trigger language plpgsql set search_path='' as $$
begin
  perform pg_advisory_xact_lock_shared(641037782);
  if new.policy_version is distinct from (select max(version) from public.photo_submission_terms) then
    raise exception 'Review the current submission terms';
  end if;
  return new;
end;
$$;
revoke all on function community_private.verify_latest_photo_terms() from public,anon,authenticated;
create trigger photo_consent_current_version before insert on public.photo_submission_consent
  for each row execute function community_private.verify_latest_photo_terms();

revoke all on function public.write_photo_comment(uuid,uuid,text,uuid),
  public.change_photo_comment(uuid,uuid,text),public.report_photo_content(uuid,uuid,text,uuid),
  public.resolve_photo_report(uuid,uuid,text),public.publish_photo_terms(uuid,text) from public,anon,authenticated;
grant execute on function public.write_photo_comment(uuid,uuid,text,uuid),
  public.change_photo_comment(uuid,uuid,text),public.report_photo_content(uuid,uuid,text,uuid),
  public.resolve_photo_report(uuid,uuid,text),public.publish_photo_terms(uuid,text) to service_role;

-- The policy text is public, while the administrator's identity stays internal.
revoke select on public.photo_submission_terms from anon, authenticated;
grant select(version,body,created_at) on public.photo_submission_terms to anon, authenticated;

create function public.get_photo_discussion_counts(p_submissions uuid[])
returns table(submission_id uuid, comment_count bigint)
language sql stable set search_path='' as $$
  select c.submission_id,count(*)
  from public.photo_comments c join public.photo_submissions p on p.id=c.submission_id
  where c.submission_id=any(p_submissions) and p.status='approved' and c.status='visible'
    and (c.parent_id is null or exists(
      select 1 from public.photo_comments parent where parent.id=c.parent_id and parent.status='visible'
    ))
  group by c.submission_id;
$$;
revoke all on function public.get_photo_discussion_counts(uuid[]) from public,anon,authenticated;
grant execute on function public.get_photo_discussion_counts(uuid[]) to service_role;
