# Phase 2 membership and engagement

The storefront adds email/password registration and reuses its Google OAuth flow. Members can publish a username, display name and avatar, save finds to private favorites or named lists, post and reply to product comments, edit or remove their own comments, react, report another member’s comment, and track their own votes and deal submissions. A moderator can hide or restore comments, resolve or dismiss reports, and accept or decline submitted deals. Approval records a review decision. Publishing remains an explicit catalog administration action.

The database migration adds row-level security, column-level grants, limited staff RPCs, private per-member rate counters and an avatar bucket. It preserves the existing catalog, anonymous votes and prior recorded counts. Old guest vote endpoints cannot read or write member vote keys. Public comment and reaction counts come from stored activity. Saved lists, vote history and submission status remain private. The application never needs a service key in the browser.

## Verification

- Applied the migration to an isolated restored database and passed 34 new pgTAP checks for cross-account privacy, role escalation, cross-product replies, rate limits, ownership and trusted vote identity.
- Ran the 36 existing Phase 0, Phase 1 and Phase 1.1 database checks against the resulting schema.
- The browser completed email signup and confirmation, public profile creation, favorites and a wishlist, product reactions and votes, threads, comment edits and removal, reports, and staff moderation against a local Cloudflare Worker with isolated PostgreSQL, PostgREST, Supabase Auth and email. Guest and ordinary member moderation checks passed. No test changed the hosted catalog.
- Captured the registration, account, profile, product discussion and moderation screens at 390, 768 and 1,440 px. All 15 captures fit the viewport. Axe found zero WCAG A/AA violations on the five tested screens.
- The Phase 2 Cloudflare branch build passed. Its public homepage, sign-in and discovery pages responded successfully, and discovery showed all 16 products. Full hosted registration, Google callbacks and real avatar upload still require the hosted staging sequence below.
- Hosted database inspection confirmed all 16 products, 2 categories, 5 retailers, 7 homepage sections and the existing vote. The migration ledger still contains only the two Phase 0 versions. The independent preview needs the Phase 1 and Phase 2 migrations before the complete hosted membership workflow can run.

## Hosted staging sequence

1. Confirm a restorable backup and a plan for the Phase 0 Worker serving the current staging URL before changing retailer privileges. That Worker still projects every retailer column. The Phase 1 preview uses the compatible explicit projection. Keep public traffic on its current destination.
2. Apply pending migrations in order to the approved Savers Haven staging target. Verify security advisors and roles, then verify Phase 1 artwork upload/read/cleanup, product save, vote persistence, affiliate tracking and Google/email login on the Phase 1 preview. Confirm PR #2 checks before merge.
3. Phase 2’s preview serves the catalog. Keep the public Vite build variables and server-only runtime secret scoped to the review environment. In Supabase Authentication → URL Configuration, allow `https://codex-phase-2-membership-savers-haven.buzza2026.workers.dev/auth` and `https://codex-phase-2-membership-savers-haven.buzza2026.workers.dev/reset-password` before testing callbacks.
4. Enable new sign-ups and confirmed email in Supabase Authentication when the hosted test window is authorized. Verify email delivery capacity, default auth rate limits and the existing Google provider. Supabase’s default email delivery restrictions may require an authorized custom SMTP configuration for public registration.
5. Use disposable staging accounts to test confirmation, Google signup, profile/avatar upload and removal, private favorites/wishlists, threaded discussions, moderation and recorded votes. Remove only the test data created for this run. Confirm equal production catalog counts and keep public routing unchanged.

Existing administrators can moderate by default. To delegate moderation separately, a project owner or authorized server administrator adds the verified user’s UUID to `public.member_moderators` through trusted database access. Public and ordinary authenticated roles cannot create role assignments.

Development retains the editorial layout settings, geometric thumbnails and original dimensional reaction stickers for later phases.
