alter table public.affiliate_networks add column website_url text
  check (website_url is null or (length(website_url) <= 2000 and website_url like 'https://%'));

-- The owner supplied these public sites separately from any private dashboard URLs.
update public.affiliate_networks as platform
set website_url = source.website_url
from (values
  ('amazon associates', 'https://affiliate-program.amazon.com/'),
  ('rakuten advertising', 'https://rakutenadvertising.com/'),
  ('impact.com', 'https://impact.com/'),
  ('lasso', 'https://getlasso.co/')
) as source(normalized_name, website_url)
where lower(btrim(platform.name)) = source.normalized_name
  and platform.website_url is null;

insert into public.affiliate_networks (name, approval, approval_source, website_url)
values ('ShopMy', 'approved', 'Owner confirmed ShopMy creator acceptance on 2026-12-04', 'https://shopmy.us/')
on conflict (lower(btrim(name))) do update set
  website_url = coalesce(affiliate_networks.website_url, excluded.website_url),
  approval = case when affiliate_networks.approval in ('unknown', 'pending') then excluded.approval else affiliate_networks.approval end,
  approval_source = case when affiliate_networks.approval in ('unknown', 'pending')
    then excluded.approval_source else affiliate_networks.approval_source end;
