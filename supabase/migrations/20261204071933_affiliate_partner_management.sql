create table public.affiliate_networks (
  id uuid primary key default gen_random_uuid(),
  name text not null check(length(btrim(name)) between 1 and 100),
  approval text not null default 'unknown' check(approval in ('unknown','pending','approved','declined','suspended')),
  approval_source text check(approval_source is null or length(approval_source)<=200),
  dashboard_url text check(dashboard_url is null or (length(dashboard_url)<=2000 and dashboard_url like 'https://%')),
  notes text not null default '' check(length(notes)<=4000),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index affiliate_network_name_idx on public.affiliate_networks(lower(btrim(name)));

create table public.affiliate_programs (
  id uuid primary key default gen_random_uuid(),
  retailer_id uuid not null references public.retailers(id) on delete restrict,
  network_id uuid references public.affiliate_networks(id) on delete restrict,
  name text not null check(length(btrim(name)) between 1 and 100),
  approval text not null default 'unknown' check(approval in ('unknown','pending','approved','declined','suspended')),
  dashboard_url text check(dashboard_url is null or (length(dashboard_url)<=2000 and dashboard_url like 'https://%')),
  commission_terms text not null default '' check(length(commission_terms)<=200),
  cookie_duration_hours integer check(cookie_duration_hours between 0 and 87600),
  notes text not null default '' check(length(notes)<=4000),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(id,retailer_id)
);
create unique index affiliate_program_name_idx on public.affiliate_programs(retailer_id,network_id,lower(btrim(name))) nulls not distinct;
create index affiliate_program_network_idx on public.affiliate_programs(network_id) where network_id is not null;

alter table public.products add column affiliate_program_id uuid;
alter table public.products add constraint products_affiliate_program_retailer_fkey
  foreign key(affiliate_program_id,retailer_id) references public.affiliate_programs(id,retailer_id) on delete restrict;
alter table public.products add constraint products_affiliate_program_needs_retailer
  check(affiliate_program_id is null or retailer_id is not null);
alter table public.product_retailer_offers add column affiliate_program_id uuid;
alter table public.product_retailer_offers add constraint offers_affiliate_program_retailer_fkey
  foreign key(affiliate_program_id,retailer_id) references public.affiliate_programs(id,retailer_id) on delete restrict;

alter table public.product_clicks add column affiliate_program_id uuid references public.affiliate_programs(id) on delete restrict;
alter table public.product_clicks add column affiliate_network_id uuid references public.affiliate_networks(id) on delete restrict;
create index product_clicks_network_at_idx on public.product_clicks(affiliate_network_id,clicked_at desc) where affiliate_network_id is not null;
create index product_clicks_program_idx on public.product_clicks(affiliate_program_id) where affiliate_program_id is not null;
create index products_affiliate_program_idx on public.products(affiliate_program_id) where affiliate_program_id is not null;
create index offers_affiliate_program_idx on public.product_retailer_offers(affiliate_program_id) where affiliate_program_id is not null;

create table public.affiliate_conversion_reports (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.affiliate_programs(id) on delete restrict,
  network_id uuid references public.affiliate_networks(id) on delete restrict,
  external_id text not null check(length(btrim(external_id)) between 1 and 180),
  occurred_on date not null,
  currency text not null check(currency ~ '^[A-Z]{3}$'),
  commission numeric(16,4) not null,
  status text not null check(status in ('pending','confirmed','paid','reversed')),
  source_reference text not null check(length(btrim(source_reference)) between 1 and 300),
  imported_by uuid references auth.users(id) on delete set null,
  imported_at timestamptz not null default now(),
  unique(program_id,external_id)
);
create index affiliate_reports_date_idx on public.affiliate_conversion_reports(occurred_on desc);
create index affiliate_reports_network_idx on public.affiliate_conversion_reports(network_id) where network_id is not null;

alter table public.affiliate_networks enable row level security;
alter table public.affiliate_programs enable row level security;
alter table public.affiliate_conversion_reports enable row level security;
revoke all on public.affiliate_networks,public.affiliate_programs,public.affiliate_conversion_reports from public,anon,authenticated;
grant select,insert,update on public.affiliate_networks,public.affiliate_programs to authenticated;
grant select on public.affiliate_conversion_reports to authenticated;
grant all on public.affiliate_networks,public.affiliate_programs,public.affiliate_conversion_reports to service_role;
create policy affiliate_network_admin on public.affiliate_networks to authenticated
  using ((select public.has_role((select auth.uid()),'admin')))
  with check ((select public.has_role((select auth.uid()),'admin')));
create policy affiliate_program_admin on public.affiliate_programs to authenticated
  using ((select public.has_role((select auth.uid()),'admin')))
  with check ((select public.has_role((select auth.uid()),'admin')));
create policy affiliate_report_admin on public.affiliate_conversion_reports for select to authenticated
  using ((select public.has_role((select auth.uid()),'admin')));

insert into public.affiliate_networks(name,approval,approval_source) values
 ('Amazon Associates','approved','Owner confirmed on 2026-12-04'),
 ('Rakuten Advertising','approved','Owner confirmed on 2026-12-04'),
 ('Impact.com','approved','Owner confirmed on 2026-12-04'),
 ('Lasso','approved','Owner confirmed on 2026-12-04')
on conflict do nothing;

create function community_private.snapshot_affiliate_click()
returns trigger language plpgsql set search_path='' as $$
begin
  if new.offer_id is null then
    select p.affiliate_program_id into new.affiliate_program_id
      from public.products p where p.id=new.product_id and p.retailer_id=new.retailer_id;
  else
    select o.affiliate_program_id into new.affiliate_program_id
      from public.product_retailer_offers o where o.id=new.offer_id
        and o.product_id=new.product_id and o.retailer_id=new.retailer_id;
  end if;
  select p.network_id into new.affiliate_network_id from public.affiliate_programs p where p.id=new.affiliate_program_id;
  return new;
end;
$$;
revoke all on function community_private.snapshot_affiliate_click() from public,anon,authenticated;
create trigger product_click_affiliate_snapshot before insert on public.product_clicks
  for each row execute function community_private.snapshot_affiliate_click();

create function public.get_affiliate_click_totals(p_since date,p_until date,p_group text)
returns table(group_id uuid,clicks bigint)
language sql stable set search_path='' as $$
  select case p_group when 'product' then c.product_id when 'retailer' then c.retailer_id when 'network' then c.affiliate_network_id end,
    count(*)
  from public.product_clicks c
  where (select public.has_role((select auth.uid()),'admin'))
    and p_group in ('product','retailer','network')
    and p_until>=p_since and p_until-p_since<=366
    and c.clicked_at >= (p_since::timestamp at time zone 'UTC')
    and c.clicked_at < ((p_until+1)::timestamp at time zone 'UTC')
    and c.source_tag is distinct from 'retailer-release-verification'
  group by 1 order by 2 desc,1 nulls last;
$$;
revoke all on function public.get_affiliate_click_totals(date,date,text) from public,anon;
grant execute on function public.get_affiliate_click_totals(date,date,text) to authenticated;

create function public.import_affiliate_conversions(p_program uuid,p_admin uuid,p_source text,p_rows jsonb)
returns integer language plpgsql set search_path='' as $$
declare imported integer; origin_network uuid;
begin
  if not exists(select 1 from public.user_roles where user_id=p_admin and role='admin') then
    raise exception 'Administrator access required';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 500 then
    raise exception 'A report must contain 1 to 500 rows';
  end if;
  select network_id into origin_network from public.affiliate_programs where id=p_program for share;
  if not found then raise exception 'Affiliate program is unavailable'; end if;
  insert into public.affiliate_conversion_reports(program_id,network_id,external_id,occurred_on,currency,commission,status,source_reference,imported_by)
    select p_program,origin_network,btrim(r.external_id),r.occurred_on,r.currency,r.commission,r.status,btrim(p_source),p_admin
    from jsonb_to_recordset(p_rows) as r(external_id text,occurred_on date,currency text,commission numeric,status text)
    on conflict(program_id,external_id) do nothing;
  get diagnostics imported = row_count;
  return imported;
end;
$$;
revoke all on function public.import_affiliate_conversions(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.import_affiliate_conversions(uuid,uuid,text,jsonb) to service_role;

-- Preserve the ability of the legacy admin to move a product to another retailer.
create function community_private.clear_stale_product_program()
returns trigger language plpgsql set search_path='' as $$
begin
  if old.retailer_id is distinct from new.retailer_id
    and old.affiliate_program_id is not distinct from new.affiliate_program_id then
    new.affiliate_program_id := null;
  end if;
  return new;
end;
$$;
revoke all on function community_private.clear_stale_product_program() from public,anon,authenticated;
create trigger products_clear_stale_affiliate_program before update of retailer_id on public.products
  for each row execute function community_private.clear_stale_product_program();
