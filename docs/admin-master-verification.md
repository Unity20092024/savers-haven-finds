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

## Community matchup checkpoint

- Both formats reuse ordinary poll entries and results. Optional choice images, an editable draft, a closing time, a public permalink and social metadata are supported. Drafts with existing votes cannot be edited after unpublishing.
- Mobile Chromium verified creation of both drafts, editing, publishing, signed-out draft refusal, member sign-in return, one recorded vote per matchup, real percentage and count, results after reload and regular-member refusal on the community administration route. Both published result views passed mobile WCAG axe scans. The preview images in the review bundle use isolated catalog-independent records. No shared fixtures were published.
- The build, type check, lint, and 25 application tests passed. A restored database passed 189 pgTAP assertions after applying migration `20261208123308`. The original community, poll, quiz and leaderboard tests still pass.
- Hosted deployment is backward-compatible with the earlier schema. The authoring screen reports that the migration is required. The shared project still lists 13 migrations through `20261204150003`. Its hosted backup list was empty and point-in-time recovery was disabled. The migration remains pending until a current recovery point can be verified. A Worker rollback can leave the additive columns and function in place, which preserves any created activities and votes.
- Remaining format work includes sequential matchups and article embedding.

## Multi-question trivia and resource checkpoint

- A saved trivia draft contains between 2 and 10 public questions and a separately stored private answer key. Members answer one question at a time, review the correct answers and explanations after submission, and receive the existing 5-point community award for a perfect score. One complete attempt is stored in the database. The old quiz endpoint rejects multi-question submissions.
- The browser test used isolated credentials and database rows. It created and reopened a draft in a fresh administrator session, edited the explanation, published, submitted, refreshed, signed out, signed in from a clean desktop browser and read the result again through a separately started Worker backed by the same isolated database. A second member could not see the answer key before participating. The mobile result passed its WCAG axe scan.
- A second browser test uploaded the same source image twice through the article editor and received one storage path. It saved paragraph, flip card, list and conversation blocks in the draft, reopened the image reference in a clean administrator session, and published. Image dimensions, HTTP 304 and 404 after unpublishing passed. The media service in this test is an isolated Storage HTTP adapter. Hosted uploads were not exercised.
- Migration `20261208213644` passed against the isolated snapshot. Type check, lint, the Vite build, 25 application tests, and 207 database assertions across 15 files passed. The test also checked that the earlier community engine remains compatible.
- The independent hosted project reports Supabase Free, 14,685,875 database bytes and 1,128,190 object bytes. The [resource usage and recovery report](resource-usage-and-recovery.md) maps tables and buckets, records current limits and growth estimates, and describes how to rehearse export and recovery. The hosted preview shares the live project, so it receives read-only smoke tests. No hosted migrations or fixture writes were made.

## Recovery and editorial checkpoint

- [Current recovery checkpoint and rollback procedure](recovery-checkpoint-20261208.md) records the encrypted database and media export, a successful application restore, all 63 foreign key checks, and a matching 1,128,190-byte object readback. No hosted mutations were performed.
- Isolated tests exercised the existing list schema and new per-item media and affiliate card, conversation photo, alignment and displayed time. Article social cards use saved shared and X assets with independent X alt text, draft authorization and live crawler metadata after publishing. The local previews simulate crops and platform layout.
- The homepage administrator can choose coordinated section and card surfaces while keeping the existing storefront defaults. Contrast and borders use the effective surface. Remaining editorial and community requirements stay in the master checklist.

## Embedded activities and article diagnostics

- The article editor stores up to five distinct community activity IDs; article and standalone views share the existing activity and member entry records. Draft activities are excluded from the picker and an unpublished activity no longer renders. Preview mode displays the activity without participation controls.
- Isolated Chromium verified the editor save and preview, inline member voting, the shared standalone tally, one persisted vote after reload, and removal after unpublishing. Live staging receives read-only smoke checks.
- The article editor and SEO studio share advisory checks for title and description length, canonical URL, heading levels, featured image and block alternative text. These are local editorial checks. Publishers control the saved metadata.
