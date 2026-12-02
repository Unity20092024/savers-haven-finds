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

Migration `20261202145607_storefront_engagement_rankings.sql` was reviewed and applied on an isolated database restore. Hosted ranking, comments and member voting need the prerequisite Phase 1 and 2 migrations and the compatibility release sequence in the existing verification reports. No hosted migrations or production deployment are part of this branch.

The native article migration `20261202150824_native_editorial_articles.sql` creates the article schema, publication policies and deduplicated server-only views. The article editor uses the existing administrator role and offers drafts, scheduling, structured paragraphs, headings, quotes, images and product links, with reusable article appearance and a live preview. Article pages use one information strip, linked contents and both quote treatments. Permission and view-deduplication checks passed against the isolated database. Hosted publication is gated on applying the migration sequence to the approved review environment.

## Verification results

| Check | Result |
| --- | --- |
| Unit and database | All 16 unit tests and 92 pgTAP checks passed. The SQL checks include full Phase 0–2 regressions, role and publication controls, permanent article URLs, deduplicated article views, ranking windows, genuine vote totals, and guest limits. |
| Browser storefront | Chromium verified a guest vote through the homepage, gallery and product page, switching, reload persistence, and removal. It verified the BUY HERE redirect and recorded click, existing favorite control, comment dialog, sign-in return URL, live count, and administrator ranking preview. |
| Browser articles | Chromium verified that guests cannot access drafts or the editor, an administrator can publish a draft and save appearance changes, article reading time and dates are computed, views deduplicate, contents navigation expands and minimizes, and both quote styles render. |
| Responsive and accessibility | Captured actual screens against the isolated review database. Homepage widths were 390, 768 and 1,440 px. Axe found zero WCAG A/AA violations on the homepage, comment dialog, desktop article and mobile article. |
| Build | Type checking, lint, and the Cloudflare-compatible Vite build passed. The build still emits the existing Vite CSS sourcemap and plugin timing warnings. |

The draft review branch is `codex/master-storefront-engagement` and stacks on the existing Phase 2 PR. Its Cloudflare branch preview is `https://codex-master-storefront-engagement-savers-haven.buzza2026.workers.dev`. Public Cloudflare smoke tests use existing records. The full interactive tests use an isolated restored database with clearly identified fixture activity, and no fixture data enters the hosted catalog.

## Next dependencies

- Apply the pending migrations in order only after the Phase 0 Worker compatibility gate and the hosted staging database checks described in the Phase 1 and Phase 2 reports. Recheck hosted Google and email authentication, publication, artwork/storage, guest and member votes, real affiliate tracking, and comments. The previews currently use the shared hosted Supabase project, whose live ledger has not been advanced here.
- Extend per-product sticker and topic badge overrides, audited historical engagement imports/corrections, saved articles and member article discussions. Continue the remaining roadmap in its approved order.
