# Updated master prompt storefront implementation

This continuation builds on the Phase 2 draft and keeps the existing Savers Haven application, product data, galleries, homepage editor, announcement bar, authentication providers, affiliate routes, and visual identity. The original references are layout guidance. The store uses its own images, typography and graphics.

## Findings and implementation

- The hosted migration ledger previously confirmed only Phase 0. The storefront expected the later recorded vote RPC, so a guest vote could fail on the preview. The Worker now uses the newest available guest vote RPC. For the Phase 0 path it writes atomically through the existing RPC and counts individual recorded rows. Imported aggregate counters remain excluded. Member voting still requires the Phase 2 database migration.
- The new migration applies persistent guest vote limits per browser key and, when the Cloudflare request provides trusted network metadata, per keyed network hash. Member votes use the existing account-based RPC and limit. No raw network address is stored. A guest vote carries over in the same browser. A member vote is tied to the account. Clearing browser state resets guest identity, so guest limits are abuse controls and cannot identify a person.
- Product cards reuse the existing discussion interface in a dialog. The dialog has a thumbnail, name, genuine comment count, and the existing profile, reply, moderation, and reaction paths. After sign-in with email/password, a product discussion link returns the member to that product's discussion.
- The default public CTA is **BUY HERE**. Global and per-product wording is stored through the existing authorized homepage settings editor. Product detail pages, gallery popouts, and eligible cards continue through the tracked affiliate redirect.
- The HOT section uses a red background, translucent heading, flame artwork and circular photographs. Trending uses a consistent parallelogram thumbnail and glossy red zigzag-arrow image-corner sticker. Category badges sit on the bottom image edge. The existing mosaic, trapezoid grid, spotlight, categories and scrolling collection remain available.

## Ranking formula

The default window is seven days with a minimum of two recent upvotes. HOT additionally requires at least 70% positive votes. Trending and HOT score each qualifying product as `(upvotes × vote weight + secondary score) × upvotes / (upvotes + downvotes)`. The secondary score is the sum of weighted visible comments, unique member saves, and unique browser views, capped at the number of upvotes. Defaults are 5 per upvote, 1 per comment or saver, and 0.1 per viewer. A change of vote refreshes the recorded timestamp. A removed vote contributes nothing.

The homepage editor can change the window, thresholds and weights, preview that window from real rows, exclude products from automatic rankings, pin editorial products above the ranking, or choose a fully manual section. Low activity leaves the automatic homepage sections empty. The isolated browser fixture explicitly seeds activity on its own database to review both layouts. It does not affect the hosted catalog.

## Review boundaries

Migration `20261202145607_storefront_engagement_rankings.sql` was reviewed and applied on an isolated database restore. Hosted ranking, comments and member voting need the prerequisite Phase 1 and 2 migrations and the compatibility release sequence in the existing verification reports. No hosted migrations or production deployment are part of this branch. Native article routes and the article CMS are absent from the current application, so the article information strip, contents, quotes and editor controls require the next implementation milestone.
