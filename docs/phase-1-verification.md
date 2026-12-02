# Phase 1 development and verification log

Phase 0 merged after Supabase key revocation and the post-rotation staging checks. Phase 1 is on its own review branch. Its application and migration were exercised against local databases and have not been deployed to the hosted Worker.

## Milestones

1. Preserve the existing hero, product galleries, and brand palette. Add responsive search and navigation, permanent product and category URLs, curated collections, and an administrator-only link in the signed-in account menu.
2. Add editorial headings and reusable feature, mosaic, compact, horizontal, mixed, scrolling, category, slider, and ranked layouts. The default homepage leads with a featured product and eight compact trending cards. It keeps the interactive product wall and uses category imagery from the catalog until custom images are configured.
3. Add Homepage Design and Site Settings in the existing admin. Preview typography, colors, images, shapes, section order, limits, content selection, decorative assets, and marquee changes. Announcement schedules use the administrator’s device time zone and are stored as UTC instants.
4. Add retailer editing and all-or-nothing CSV import for new products. Products use retailer metadata and individual affiliate URLs. Imports default to drafts. Use the dashboard’s CSV template and separate multiple gallery image URLs with a pipe.
5. Reuse server-only redirect and view tracking, existing voting, and stored price history. The chart requires at least two recorded numeric prices at different times. The storefront does not infer prices from missing data. Purchase, popularity, and price claims that lack evidence have no automatic badge.

## Verification

| Area | Result |
| --- | --- |
| Catalog and migrations | Applied all three migrations to a clean PostgreSQL compatibility fixture and verified the backup restored all 16 products, 2 categories, 5 retailers, 7 homepage sections, 1 settings row and 1 vote. All 29 pgTAP checks passed. |
| Authorization | A guest was redirected from the admin route. A signed-in non-admin landed on the storefront, was denied direct admin access, and had no admin link. The administrator could save section and marquee settings. Public readers could discover retailers but could not query retailer notes. |
| Functionality | Chromium verified discovery and search, category and collection pages, legal and contact routes, draft and unknown-product 404s, product galleries, reversible voting, tracked views and affiliate redirects, CSV import, and price history after actual local price updates. |
| Accessibility and responsive layout | Captured 12 screenshots at 390, 768, and 1440 px. Checked document width, marquee pause/resume, and reduced motion. Axe reported zero WCAG A/AA violations on the homepage, discovery, product, and admin design screens in the tested states. |
| Build | Type checking, nine unit tests, the Cloudflare build, and Wrangler packaging dry run passed. Lint reported six existing Fast Refresh warnings. npm audit reported zero vulnerabilities. |

## Release review

- The header and favicon use an interim Savers Haven shopping-bag mark. The approved logo is needed as a separate image file to produce exact header and favicon variants. Set the public contact address in **Admin → Homepage Design** before release.
- Supabase configuration confirms Google, Facebook, and X are enabled and public registration is disabled. The locally tested sign-in page offers all three. Facebook and X callbacks still need a hosted sign-in check. The owner verified Google on the Phase 0 Worker.
- Verify real Storage API upload and preview for stickers and category artwork on the hosted Worker during the staging review. The local browser fixture exercised the editor and public image references. The private bucket and its access rules remained protected by the existing RLS policies.
- Deploy the Phase 1-compatible Worker to approved staging before applying the additive retailer notes permissions migration to that project. The earlier Worker used a wildcard retailer projection, which cannot read the restricted notes column after migration. Run the hosted regression checks before releasing to public traffic.

## Phase 1.1 visual refinement

The actual homepage opens with a three-card editorial mosaic. It continues with three horizontal parallelogram cards, a two-column trapezoid grid, category cards, one spotlight, and a horizontal collection. Twelve product cards appear once each. Section editors can set heading style, border intensity, and layout spacing alongside the existing image shape, colors, stickers, and content controls. The preview uses the same layout components as the storefront.

The 390 px-wide homepage measures 3,073 px tall, down from 7,877 px in a matched browser run. The previous full-page screenshot loaded only 7 of 27 homepage image elements. Scrolling and decoding loaded all 27 with zero failed image requests, confirming that the blanks came from lazy loading during capture. The new captures scroll and decode every image, including the offscreen part of the horizontal collection, before taking the screenshots. The discovery verification also decodes the primary images of all 16 products.

The independent Supabase audit found one individual vote row and 2,113 votes in the imported aggregate columns. It found 16 imported comparison prices, 16 badge strings, and no products flagged as trending. The refined public storefront gets totals from individual vote records, retains the original catalog fields for administration, and omits unsubstantiated badges, comparison prices, and retailer partnership claims. The `recorded_vote_totals` migration adds server-only aggregate and vote RPCs without rewriting the imported records. It must be available in the review environment before testing refined voting.

Email sign-in, administrator product editing, reversible voting, and affiliate click recording were exercised locally. The hosted Phase 0 Worker still serves the storefront and sign-in page. Supabase returned the expected authorization redirects for Google, Facebook, and X. Completing their hosted callbacks requires a provider account, and the refined artwork upload needs a working Phase 1 preview. The Cloudflare log showed that Vite stopped before bundling because the preview build supplied a privileged key as `VITE_SUPABASE_PUBLISHABLE_KEY`. The owner corrected the build setting. Use a publishable key for that build variable and keep the privileged key in the Worker’s runtime `SUPABASE_SECRET_KEY` binding. The Supabase migrations remain local and public traffic is unchanged.
