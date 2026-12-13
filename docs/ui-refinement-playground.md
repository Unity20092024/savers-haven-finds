# Savers Haven UI refinement review

The source checkpoint is `70d10a8` on PR #7. The new work is on `codex/ui-refinement`. The existing public homepage, header, logo, hero, top section and footer remain on their current designs. The approval gate is the protected design playground. Integrating these concepts into homepage settings and layouts is a separate step after approval.

## Playground

- The signature card uses inset photography, a stone-black surface, labeled engagement actions, separate vote states and one hot-pink tracked purchase action with the paid-link disclosure.
- Mini discoveries use two columns below 390 pixels and three above. Editorial photos use two columns, coordinated frames, corner stickers and product details on the lavender surface. Spotlight cards pair a thumbnail with a compact black information area.
- The comparison uses the first populated current product sections and proposed section samples. Product prices and engagement totals come from catalog records. The screenshot environment uses isolated records, including a long-title fixture.
- The preview requires a Savers Haven administrator session on the exact staging branch or a loopback test server. The staged vote buttons display temporary selection states against the catalog counts. Authenticated interactions beyond those preview states use existing product workflows.

## Supplemental changes

- Article gallery, comparison, list, conversation, result and flip-card images now use the same file picker and drop target as the other Studio editors. Existing product, homepage and SEO upload controls use their established storage paths and access policies.
- Mobile admin tabs can wrap and stay within the viewport. Narrow product listings stack their controls, and Community Activities uses the existing administration navigation.
- The matchup builder supports VS, OR and Love It or Hate It, with a shared live preview, optional HTTPS images and secure file uploads. Published results reuse the existing vote API and totals. Draft image references stay private.
- The new migration `20261213031250_visual_matchup_media` follows the pending poll-formats migration `20261208123308`. Rehearsals use isolated databases. The shared Supabase project still needs a fresh restorable recovery point and the owner's approval before any hosted migration. The SEO migration `20261211160002` remains a separate milestone.

## Review limits

The Markdown contained composition notes for nine Okapi examples. The available image attachments were the glossy sticker sheet and VS/OR composition. Review of the nine original screenshots is pending. Browser screenshots are from Chromium with emulated viewports and isolated data. Physical Android and other browser engines require separate visual verification.

## Verification

- Local build, lint, type check and 29 application tests passed. The isolated SQL suite passed 231 assertions, including five checks for the new visual matchup format and private image references.
- Chromium covered the playground at 320, 360, 390, 430, 768, 1024 and 1440 pixels. It verified guest and member exclusion, image decoding, vote select/change/remove, favorites, comment posting, gallery, clipboard sharing, the affiliate redirect and the scoped axe accessibility scan.
- At 320 pixels, the dashboard tabs remained usable. The OR builder saved and edited an uploaded image, returned 404 from the public asset endpoint before publication, served the JPEG after publication and recorded a vote with real results.

## Official reference pack revision

Reviewed DESIGN-SPEC.md and all nine original PNGs supplied by the owner. Reference 01 leads the full-color grid. Reference 07 guides the rounded stone-black feature card, including its two separate pink retailer links. References 03 through 06 and 08 inform the photo, editorial and decorative treatments. Reference 09 was reviewed for secondary color guidance. Bakery branding, imagery and copy do not appear in the app.

Appearance & Design now saves a per-section card choice using the existing homepage design setting. Both options are available in the live admin preview. The public homepage continues to use its approved layout while the proposed treatments await review. Preview photography comes from the catalog and published articles, and an isolated article fixture fills the editorial section in the review captures. The shared VS/OR artwork uses the existing controls and publication model.

No database migration is needed for the card-style selection. The hosted SEO, poll-format and matchup-media migrations remain separate pending work.

## Dark editorial approval preview

The dark editorial proposal continues from `021f95f`. It presents one continuous below-hero experience with the approved site header, marquee, artwork and top navigation. The public homepage still uses its approved rendering. No hosted database migration or live homepage settings change is needed for this preview.

The Appearance & Design editor offers featured, medium, compact, horizontal, tilted and photo cards, along with four dark section surfaces. It uses the existing settings document and keeps saved legacy choices readable. The protected preview uses catalog products and excludes the temporary Test entry through a read-time filter. Featured cards retain their engagement actions. Both pink retailer links resolve to the same tracked offer. The community section reuses the layered VS/OR board and links to published activities when available.

The proposed layout is at `/design-playground` on the `codex/ui-refinement` staging Worker and requires an administrator account. Captures use an isolated catalog and publish a sample article only in the isolated environment. Their engagement totals come from the isolated database. The live review uses available published content and identifies preview-only activities. Review and approve this route before integrating it into the homepage.

## Dark editorial refinement 02

The protected review builds on the approved palette at `fae7588`. The “Bake of the Year” composition in Reference 04 informed Worth a Closer Look and Have Your Say. Open photo collections alternate tilted frames and keep captions upright. The comparison uses two independent frames and the existing layered VS/OR centerpiece. Published matchups retain their eligibility checks, voting, recorded totals and sharing. When no published matchup is available, selecting a catalog image reveals its product link. Featured Discovery and Spotlight keep their enclosed dark cards.

Appearance & Design stores the chosen presentation beside the existing per-section card style. Its editor previews enclosed cards, open photos and an open comparison. These choices await homepage integration approval. Glossy stickers anchor to the photo frame, with individual photo clipping applied inside the frame.

The Personality Quiz editor saves the optional headline, introduction, cover, sticker, answer images, alternative text and emojis in the existing article block. Draft media uses private storage previews. Public media checks include cover and answer references in published blocks. The weighted scoring, result permalink and sharing remain in place. The playground sample quiz provides a review without publishing any content. No hosted migration is required for these changes.
