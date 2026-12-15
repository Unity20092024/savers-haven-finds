# Savers Haven frontend experiment

The approved comparison branch is `codex/ui-refinement` at `0cd321996332dc580e5060f4d43dbe7cfb030f43`. Its Cloudflare preview build succeeded with the stylesheet `design-playground-B62HW5ZC.css`. At the start of this comparison, it served the second Dark Editorial Refinement. The interrupted transfer had added dependency entries locally and had produced no deployed visual changes.

The separate `design/dippy-dot-experience` branch uses the same catalog, authentication, RLS, articles, affiliate redirect and administrative workflows. The experimental shell is enabled only on its specific Cloudflare preview host and the designated loopback review port. A server-validated Savers Haven administrator role gates the rendered preview. The new host serves HTML with a private cache policy and a noindex response header. The original branch remains the baseline.

## Source transfer

| Dippy Dot source | Experimental frontend |
| --- | --- |
| `src/components/home/hero.tsx` | `EditorialTransfer.tsx` uses the same Motion package and section-relative scroll offsets. Copy travels from 0 to 35 CSS pixels and photography from 0 to 90. Three overlapping photos, opposite rotations, a bright headline segment and a handwritten note build the hero composition. |
| `src/styles.css` | `EditorialTransfer.css` and `DotExperience.css` adapt the dotted field and mask, soft panel lighting, rounded geometry, inset gloss, raised shadow, 12-pixel float and reduced-motion behavior. The Caveat, Archivo Black and Space Grotesk fonts are served locally. |
| `src/components/product-card.tsx` | The existing Savers Haven cards retain their links and engagement. The experiment uses a colored shell sequence, inset image frames, rounded badges, raised purchase pills and hover lift. Full-width cards and horizontal treatments keep coordinated darker surfaces. |
| `src/components/section-heading.tsx` and `src/routes/index.tsx` | The homepage uses pill section labels, large split-color display type, a real catalog search, category chips, independent editorial sections and visible separators. Existing homepage ordering, content selection and publication controls remain in use. |
| `src/components/site-header.tsx` | The experimental header uses a sticky dark translucent navigation surface, rounded controls and an existing configured marquee. Search, submission, account and menu destinations reuse the current Savers Haven routes. |
| `src/components/home/hot-or-not.tsx` | Two photographed contenders, vote ratios derived from recorded totals, Hot and Not pills, a center VS badge and a next-pair action reuse the existing vote handler. Keyboard focus and selected state remain visible. |
| Dippy Dot community, rankings and FAQ sections | Look and spacing informed the storefront. Demo testimonials, seed votes, demo destinations and FAQ claims were excluded. Savers Haven uses its own public articles, photos, community activities and publishing controls. |

The source is the owner's [Reference Review Studio](https://github.com/Unity20092024/reference-review-studio/tree/6ac6988). The clone ran at 390, 768 and 1440 pixels with browser requests to its database blocked and its Supabase endpoint overridden to loopback. Original CSS and React rendered in the browser. The inspection supplied the original font families locally and confirmed sticky header behavior, full-page scroll, transitions, the Hot or Not pair change and FAQ expansion. At a 360-pixel scroll on desktop, text moved 10.3px and photos 26.6px. At the end of the hero, they moved 35px and 90px.

## Visual asset inventory

All eight original reference photographs are represented in Git by `.asset.json` descriptors pointing to Lovable-managed URLs. The asset endpoint returned 404 locally, and repository history and releases contained no image payloads. Read-only metadata access did not reveal a public export. An owner export of the original files would allow a complete visual comparison. The clone remained clean and no reference database, deployment or billing action was used.

| Placement | Available now | Additional asset for photo approval |
| --- | --- | --- |
| Hero overlap | Three existing catalog images with individual color frames. Browser selects 320w or 640w WebP for bundled catalog media. | Three approved 1200 × 1200 alpha WebP or high-resolution transparent originals, each showing the exact SKU on its own layer with margin for motion. Supply separate 1600 × 960 lighting/background artwork if desired. |
| Discovery grids and spotlights | Existing catalog photos, with responsive encodes for all 16 bundled images and original hosted URLs left intact. | Exact-SKU retailer or manufacturer originals, 1200 × 1200 or larger. Use the same camera angle and consistent scale within a category. Preserve packaging, finish and model details. |
| Hot or Not | Existing catalog items and tracked product links. | Two matching 1440 × 1080 editorial photos or licensed studio originals per matchup, with center-safe subjects and room for the text gradient. |
| Guides and community | Existing published editorial and community media with current publication checks. | Original 1600 × 1000 lifestyle covers and approved member imagery. Composition and captions remain separate. |
| Decorative icons | Existing Savers Haven image-corner stickers, handmade CSS gloss, a dotted texture and an independently positioned handwritten label. | Optional original transparent decorative assets at 512 × 512 if a photo-led story needs a larger sticker. |

The catalog photographs are existing project assets. Their original manufacturer or retailer permissions have not been independently established. No photography was generated, and prices, labels, buttons and vote counts remain separate HTML.
