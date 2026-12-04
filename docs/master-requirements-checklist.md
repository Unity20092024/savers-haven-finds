# Savers Haven master requirements checklist

This maps the 33 sections of the updated master prompt to implementation and verification. “Isolated” means a restored copy of the application data exercised through the existing Worker stack. “Hosted” means the Cloudflare review branch connected to the owner’s independent Supabase project.

| Master section | Implementation and verification status |
| --- | --- |
| 1. Project continuation | Existing GitHub, Supabase, Cloudflare, authentication and dashboard reused. This work continues the draft branch. |
| 2. Website vision | Discovery, editorial, affiliate links and discussions work in the app. A dedicated community page adds polls, quizzes, moderated prompts and challenges. Broader entertainment and community homepage integration remain open. |
| 3. Brand | Palette, fonts, marquee, photography and hero retained. Final branding asset handoff stays open if the owner supplies revised assets. |
| 4. Editorial homepage | Configurable mosaic, compact, horizontal, featured, circular, scrolling, category and article sections. Empty collections are handled. Gift, poll, quiz and community modules remain open. |
| 5. Editorial headings | Layered words, opacity, alignment, foreground/background colors and See All controls. Responsive preview captured. |
| 6. Geometry | Rectangle, square, rounded, circle, parallelogram, trapezoid, angled and clipped treatments in the existing card system. |
| 7. Product card variants | Large, medium, small and horizontal cards reuse existing media and engagement. Voting, galleries, comments, save and share have verified paths. Verified original-price and savings badges still require explicit provenance. |
| 8. BUY HERE | Global label and per-product override preserve affiliate redirect tracking. |
| 9. Voting | Confirmed up/down, switch, removal and persistence in the isolated browser. The database serializes changes and rate-limits writes. |
| 10. Trending and HOT | Server aggregates actual recent engagement. Owner can set thresholds, weights, exclusions and editorial pins. Automated scores exclude historical imports. |
| 11. HOT presentation | Vibrant red, larger flame stickers and two circular cards per mobile row verified using isolated fixtures. The hosted automatic collection only displays qualifying activity. |
| 12. Comments | Product drawer and detail share threads, reactions, replies, counts, moderation and sign-in return behavior. |
| 13. Corner stickers | Dimensional arrow, flame, heart, lightning, gift and three reaction options. Product/category settings cover position and size. Product and article editors now include selectable sticker thumbnails and preset color swatches. Additional artwork and automatic engagement assignment remain open. |
| 14. Topic badges | Product and category controls for badge text, visibility, style, color, text contrast and position. Article badges have per-article appearance. |
| 15. Article cards | Featured, horizontal and overlay layouts with author/date and permanent routes. More full card metadata combinations and layouts remain open. |
| 16. Article structure | Breadcrumb, topic, headline, excerpt, information strip, image, contents, blocks, products, sharing, save and related links. Video embeds and article comments remain open. |
| 17. Information strip | One container, author avatar, name, calculated reading time, MM/DD, filled eye, recorded views and optional flame. Appearance and contrast tested. |
| 18. Contents | Five headings initially, View All, Show Less, minimize, expand, navigation, presets and contrasting text. |
| 19. Quotes | Multiple individual minimal or raised quote blocks with attribution and appearance controls. |
| 20. Article appearance | Admin editor has live preview, strip, contents, quote, sticker, badge, card controls and restore defaults. |
| 21. Global appearance | Homepage controls and stable per-article palette rotation work. Additional global defaults for quote and badge assets remain open. |
| 22. Engagement management | Recorded metrics and sourced historical entries are separated. Corrections append an attributed record, preserving the predecessor and excluding it from rankings. Batch import and article pinning remain open. |
| 23. Homepage admin | Existing sections support ordering, visibility, sizing, shapes, columns, stickers, badges and preview. More category, gift, article and community content sources remain open. |
| 24. Members and Auth | Existing Google/email/password recovery preserved. Registration, profiles, saved finds, wishlists, comments, voting and activity retain local verification. Article saves use owner-only RLS. Hosted registration configuration is unchanged. |
| 25. Sharing | Permanent product and article URLs, native share, copy and Facebook share actions exist. The product and article pages now offer a branded 1200 × 630 PNG download. Share/referral attribution, social crawler graphics and fuller OG metadata remain open. |
| 26. Original roadmap | Polls, quizzes, moderated discussion prompts, challenges and opt-in leaderboards are implemented in the isolated stack. Full discussion threads with reactions, persistent badges, seasonal rankings, notifications, fuller sharing and SEO, and advanced analytics remain open. |
| 27. SEO and performance | Routes, metadata, a public sitemap, lazy images, internal links, responsive layout and article pagination implemented. Structured data and fuller article canonical/OG coverage remain open. |
| 28. Infrastructure and security | Independent project verified, application snapshot encrypted and rehearsed, historical data retained, and new writes restricted. The [retailer compatibility patch](retailer-notes-rollout.md) passed isolated grant and runtime checks. The hosted restriction awaits owner approval for rollout. |
| 29. Priorities | Functional storefront, presentation and initial native articles completed. Product appearance, saved articles and audited history cover the next priority. Core community activities and downloadable sharing graphics are implemented. Remaining work appears in the corresponding sections above. |
| 30. Tests | Database, build, type, lint, browser and accessibility results are in the verification reports. Hosted assertions are listed separately from isolated browser flows. |
| 31. Screenshots | Existing mobile/tablet/desktop storefront and article captures plus current hosted and isolated workflow images. Empty hosted sections need qualifying real activity. |
| 32. Workflow | Draft PR, additive migration files, isolated tests and staging review. Public deployment remains an owner decision. |
| 33. Final report | See the [master verification report](master-storefront-verification.md) and [hosted follow-up report](hosted-followup-verification.md) and [visual and community verification report](visual-community-verification.md). |
