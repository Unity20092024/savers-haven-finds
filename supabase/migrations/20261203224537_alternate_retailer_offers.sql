create table public.product_retailer_offers (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  retailer_id uuid not null references public.retailers(id) on delete restrict,
  affiliate_url text not null check (length(affiliate_url) between 9 and 2000 and affiliate_url ~* '^https://[^/@[:space:]]+'),
  price_display text not null default '' check (length(price_display) <= 80),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(product_id, retailer_id)
);
create index product_retailer_offers_retailer_idx on public.product_retailer_offers(retailer_id);

alter table public.product_clicks
  add column offer_id uuid references public.product_retailer_offers(id) on delete set null;
create index product_clicks_offer_idx on public.product_clicks(offer_id) where offer_id is not null;
create index product_clicks_recent_idx on public.product_clicks(clicked_at desc);

alter table public.product_retailer_offers enable row level security;
revoke all on public.product_retailer_offers from public, anon, authenticated;
grant select, insert, update on public.product_retailer_offers to authenticated;
grant all on public.product_retailer_offers to service_role;
create policy product_retailer_offers_admin on public.product_retailer_offers
  to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

create function public.record_product_offer_click(
  p_slug text, p_offer uuid, p_referrer text default null, p_source_tag text default null
)
returns table(affiliate_url text) language plpgsql set search_path = '' as $$
declare item record;
begin
  select o.id, o.product_id, o.retailer_id, o.affiliate_url into item
  from public.product_retailer_offers o
  join public.products p on p.id = o.product_id
  join public.retailers r on r.id = o.retailer_id
  where p.slug = p_slug and o.id = p_offer and p.is_published
    and o.is_active and r.is_active and o.affiliate_url ~* '^https://[^/@[:space:]]+'
  for share of o, r;
  if not found then return; end if;
  insert into public.product_clicks(product_id, retailer_id, offer_id, referrer, source_tag)
    values(item.product_id, item.retailer_id, item.id, left(p_referrer, 500), left(p_source_tag, 64));
  update public.products set click_count = click_count + 1 where id = item.product_id;
  return query select item.affiliate_url;
end;
$$;
revoke all on function public.record_product_offer_click(text,uuid,text,text) from public, anon, authenticated;
grant execute on function public.record_product_offer_click(text,uuid,text,text) to service_role;

create function public.affiliate_click_summary()
returns table(retailer_id uuid, clicks bigint, alternate_clicks bigint)
language sql stable set search_path = '' as $$
  select c.retailer_id, count(*), count(c.offer_id)
  from public.product_clicks c
  where (select public.has_role((select auth.uid()), 'admin'))
    and c.clicked_at >= now() - interval '30 days'
  group by c.retailer_id
  order by count(*) desc;
$$;
revoke all on function public.affiliate_click_summary() from public, anon;
grant execute on function public.affiliate_click_summary() to authenticated;
