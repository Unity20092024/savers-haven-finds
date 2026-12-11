# Affiliate management

Open Admin and choose Affiliate Management. This area keeps networks and retailer-specific programs separate. A program with no network is a direct relationship. New programs default to unknown approval. Deactivation removes a partner from new selections while existing product links and historic click records retain their assignments.

Amazon Associates, Rakuten Advertising, Impact.com, Lasso and ShopMy are owner-confirmed platforms. ShopMy records creator acceptance. Each has an official public website in the dashboard. Advertiser relationships, private dashboard URLs, commission terms, cookie durations and conversion reports come from verified owner or partner information.

Product and alternate-offer editors can select a retailer-specific program. Network attribution is copied when each click is recorded. Earlier clicks are included in the unattributed group. The destination is the original saved affiliate link, including all existing parameters. Keep any restrictions on product images, shown prices and link usage from each advertiser's current agreement.

Click reporting uses inclusive UTC dates and supports product, retailer and network grouping. To import commissions, choose the advertiser program and provide a verified CSV with external_id, occurred_on, currency, commission and status. Use ISO dates, three-letter currency codes and the statuses pending, confirmed, paid or reversed. Existing program and external-ID pairs are skipped, so repeated uploads do not inflate earnings. Existing report rows are preserved during reimport.

Migration 20261204071933 was applied to hosted Supabase after a verified encrypted application snapshot and isolated migration rehearsal. The hosted readback found 17 catalog items, five retailers and the four platform records. No advertiser, conversion or commission fixtures were added to hosted Supabase. Read-only checks confirmed anonymous users cannot read affiliate networks and browser users cannot execute the privileged import function directly.

Migration 20261204150003 was applied to the same hosted project after an encrypted snapshot and isolated migration rehearsal. The hosted readback confirmed five distinct platforms with their official websites and ShopMy creator acceptance. All 17 product records and their affiliate URLs, five retailer IDs and existing account and click records matched the pre-migration snapshot.

The legacy production Worker remains on PR #5 pending confirmation of its active rollback version. PR #6 passed its preview release and still awaits the approved production rollout gate. The existing frontend checkpoint remains available as savers-haven-functional-20261204.

## Linking and product data

The application uses manually supplied links and administrator CSV uploads. Use the link issued by the platform or advertiser and check permission to use any product image, price or catalog content on Savers Haven. Account access and creator acceptance do not establish advertiser approval or a product-content license.

| Platform | Public guidance relevant to future automation |
| --- | --- |
| Amazon Associates | Use Amazon-issued tagged Special Links. Amazon limits display of pricing and availability to approved formats and permitted API data. Check the Program Content license and the approved site and link setup before using Amazon data. [Operating Agreement](https://affiliate-program.amazon.com/help/operating/agreement) · [Program Policies](https://affiliate-program.amazon.com/help/operating/policies) |
| Rakuten Advertising | Product links require an active advertiser partnership. Product Catalog feeds also require technical access approval and per-advertiser permission. [Product Links](https://pubhelp.rakutenadvertising.com/hc/en-us/articles/10623933503373-Product-Links) · [Product Catalog guidelines](https://pubhelp.rakutenadvertising.com/hc/en-us/articles/11258487715981-Product-Catalog-Data-Feed-Implementation-Guidelines) |
| Impact.com | Use tracking links for joined programs, check each brand’s deep-link rules, and use product catalogs the brand has made available to the account. [Tracking links](https://help.impact.com/partner/what-would-you-like-to-learn-about/platform-features/tracking/tracking-links/create-and-manage-links/create-tracking-links) · [Catalog access](https://help.impact.com/partner/what-would-you-like-to-learn-about/platform-features/marketing-content/product-marketplace-and-catalogs/set-product-catalog-preferences-and-notifications-as-a-partner) |
| Lasso | Its product-data and linking tools remain subject to the destination program’s requirements. Confirm account access and content-use rights before using any API output on Savers Haven. [Link handling](https://support.getlasso.co/en/articles/13391951-does-lasso-support-link-cloaking-and-how-does-it-handle-amazon-compliance) · [API reference](https://api.getlasso.co/index.html) |
| ShopMy | Use commissionable links generated in the creator tools and check merchant eligibility there. Confirm permission for off-platform product-data use and any automated link rewriting before enabling it. [Creator links](https://guide.shopmy.us/en/articles/17358891-how-to-create-a-commissionable-link) · [Auto-linking guidance](https://guide.shopmy.us/en/articles/17359610-can-i-auto-generate-affiliate-links-for-products-linked-on-my-website) |
