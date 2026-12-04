# Affiliate management

Open Admin and choose Affiliate Management. This area keeps networks and retailer-specific programs separate. A program with no network is a direct relationship. New programs default to unknown approval. Deactivation removes a partner from new selections while existing product links and historic click records retain their assignments.

Amazon Associates, Rakuten Advertising, Impact.com and Lasso were registered as owner-confirmed platforms. The migration deliberately leaves advertiser relationships, dashboard URLs, commission terms, cookie durations and conversion reports for the owner to enter from verified information.

Product and alternate-offer editors can select a retailer-specific program. Network attribution is copied when each click is recorded. Earlier clicks are included in the unattributed group. The destination is the original saved affiliate link, including all existing parameters. Keep any restrictions on product images, shown prices and link usage from each advertiser's current agreement.

Click reporting uses inclusive UTC dates and supports product, retailer and network grouping. To import commissions, choose the advertiser program and provide a verified CSV with external_id, occurred_on, currency, commission and status. Use ISO dates, three-letter currency codes and the statuses pending, confirmed, paid or reversed. Existing program and external-ID pairs are skipped, so repeated uploads do not inflate earnings. Existing report rows are preserved during reimport.

Migration 20261204071933 was applied to hosted Supabase after a verified encrypted application snapshot and isolated migration rehearsal. The hosted readback found 17 catalog items, five retailers and the four platform records. No advertiser, conversion or commission fixtures were added to hosted Supabase. Read-only checks confirmed anonymous users cannot read affiliate networks and browser users cannot execute the privileged import function directly.

The legacy production Worker remains on PR #5 pending confirmation of its active rollback version. PR #6 passed its preview release and still awaits the approved production rollout gate. The existing frontend checkpoint remains available as savers-haven-functional-20261204.
