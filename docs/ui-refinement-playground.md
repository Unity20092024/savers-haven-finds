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
