# Social sharing, editorial, advertising and community staging

| Updated prompt scope | Implementation and verification |
| --- | --- |
| 1–2. Sharing and purchase controls | Server-rendered product and article Open Graph tags, direct canonical links, Facebook, native share where supported, copy, metadata overrides and previews. Public graphics download removed. Product detail keeps BUY HERE first, separate from compact voting and sharing. Facebook-compatible raw HTML verified on hosted products and an isolated article. Meta's rendered debugger and the approved production domain are pending. |
| 3–5. What’s the Tea? | Reorderable dark article collections, featured overlay, grid, horizontal, ranked, compact and mixed layouts. Latest, most-viewed, recently published with views, and manual sources. Topic filters, admin controls and previews. The dedicated category-count tile and additional metadata combinations remain open. |
| 6–7. Advertising | Responsive image placements, upload, routing by placement, schedule, preview, destination validation and AdSense configuration fields. AdSense script is dormant. Dedicated desktop sidebar placements and live AdSense integration remain open. |
| 8–14. Show Yo Stuff | Gallery and homepage collection, sign-in return, consent, metadata-stripped JPEG preparation, pending/approved/rejected states, private staging storage, staff preview, recorded likes and moderation audit. Members can post, reply, edit and remove their own comments and report photos or comments. Moderators can dismiss reports or hide content, with an audit record. Administrators can publish and review policy versions while prior consent stays attached to the accepted version. |
| 15–17. Database and release | Alternate retailer and photo migrations are additive and and the photo discussion migration were exercised against the isolated database. The four additive migrations listed below are now applied and verified on hosted Supabase. Preview app code handles the pre-migration state. |
| Additional work | About Us supports three overlapping owner-supplied team photo cards. The admin shortcut moved to the bottom of About Us and is shown only to signed-in administrators. Alternate retailer offers use the existing redirect path and provide actual retailer-level click totals, alongside the primary BUY HERE link. |

## Hosted verification checkpoint

| Migration | Hosted status |
| --- | --- |
| `20261202231056_community_activities` | Applied |
| `20261203224537_alternate_retailer_offers` | Applied |
| `20261203224936_show_your_find_photos` | Applied |
| `20261204063319_community_photo_discussion_and_privacy` | Applied |
| `20261202004622_restrict_retailer_notes` | Pending authenticated production verification |

The four additive migrations were recorded with the repository versions. A fresh encrypted application snapshot was verified before applying them. The hosted readback confirmed private photo and report data, service-only affiliate tracking and a public photo policy that omits the administrator identity. All 16 original product IDs and their data survived. The tracked test redirect added one tagged verification click and updated its product counter. The hosted database later had one additional product and one additional storage reference. No hosted fixture photos, offers, comments or reports were retained.

TypeScript, build, lint, 19 application tests and 154 isolated database assertions passed. The isolated browser verified photo submission, approval, a persistent like, comment editing and threaded replies, reporting, policy publication and history, and authorization-aware About Us navigation. Meta Sharing Debugger requires a signed-in Meta session for the rendered preview. Facebook-compatible crawler requests succeeded for the hosted product cards.

## Retailer production rollout

PR #5 deployed to the legacy Worker from merge commit `0a109712ba91e543b4d9f92b3a2b04a8179e8a99`. The rollback version confirmed in the dashboard is `3fe9db17-645d-4a01-9d4f-93880d751ff9`. The homepage, sign-in page, catalog and BUY HERE redirect responded. The legacy admin predates the Retailers tab. An independent draft patch adds only the protected Notes control. Keep the notes grant pending until it is approved, deployed and tested through the owner's production admin session. [Legacy retailer notes PR](https://github.com/Unity20092024/savers-haven-finds/pull/6)
