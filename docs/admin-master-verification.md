# December 8 release verification

This release is on the Cloudflare branch preview. Draft PR #7 stays open.

## Hosted checks

- Read back the independent Savers Haven project and migration history. It reported 17 products, five retailers, five affiliate platforms, one account, two votes, six product views, two affiliate clicks, zero published articles and zero community activities. These are observed totals, with no fixture writes to the shared project.
- There are 13 applied migrations through `20261204150003`. This release uses existing tables and storage policies. No schema migration, permission change, or backfill was applied. The production retailer-notes rollout and its database permission change remain separate.
- Chromium preview widths tested were 320, 360, 375, 390, 414, 430, 480, 768, 1024, 1280 and 1440 CSS pixels. The page showed no horizontal overflow, broken hero images, promotional overlaps or clipped gift labels in the checked elements. WCAG 2/2.1 A and AA axe scans of the storefront at 390 and 1440 reported zero violations.
- Preview route smoke checks covered the homepage and the new public editorial archive. Authentication with an owner account and published editorial rendering are listed separately below.

## Isolated verification

- TypeScript, ESLint, production-mode Vite build and 25 Vitest tests passed. Vite reported a CSS sourcemap warning and printed the existing large-bundle advisory. The database suite passed 177 pgTAP assertions across 13 files using a restored snapshot.
- In Chromium, signed-out users were routed to the admin sign-in return flow and regular members were denied access. The disclosure entrance appeared for the authorized administrator. The Add Product form and the edit ledger rendered on a mobile viewport. The product sticker and SEO setting persisted after saving and reopening. A custom homepage section color appeared in a fresh visitor browser session.
- The private preview delivered the saved article and noindex metadata to a local administrator. The public page refused an unpublished draft and rendered the article after publication. The body, contents and both quote styles rendered. An isolated historical article entry was saved and checked directly in the ledger. Article SEO edits appeared in server-rendered HTML. Four platform simulations were captured.
- An article scheduled for the future returned 404, was excluded from the format archive, and could not expose its stored image. After setting its publication time in the past, it appeared publicly and the image proxy served the original JPEG bytes. Unpublishing removed public image access again. This verifies the time-based visibility rule using both sides of the boundary.
- A weighted Personality Quiz was created and published from the mobile studio on the isolated stack. The browser exercised keyboard answering, public result display, the copied result URL and opening that result separately. Unit tests passed deterministic ties and rejection of invalid outcome mappings.
- The article product block rendered a tracked BUY HERE link. Its redirect preserved the saved affiliate URL including its parameters.
- Media tests used local storage and records. The access-control test for the public proxy seeded a file in the fixture storage adapter. Actual phone uploads to hosted storage, owner sign-in/recovery, physical devices and real social-platform crawlers still need verification.
- Screenshots labeled `isolated` come from a separate database and browser run. Screenshots of the public staging homepage use the Cloudflare preview.

## Owner review from a phone

1. Open the Cloudflare preview and check the homepage hero, lower colors, and navigation.
2. Bookmark `/admin`. Sign in with the existing email or Google account, then check the private link at the bottom of Affiliate Disclosure.
3. Open a product, expand Engagement Settings and Product Appearance and SEO, and review the editor. A save updates the connected catalog.
4. In the Editorial Studio, create a draft, check the private preview, and compare the four SEO simulations. Keep test material unpublished in the shared project.

See [the master checklist](admin-master-checklist.md) for remaining editor, media, viral format and community work.
