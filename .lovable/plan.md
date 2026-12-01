# Savers Haven — Master Expansion Audit & Phased Roadmap

## 1. Current Project Audit

### What Is Already Working
- **Visual Identity**: Neo-Brutalist design system in `src/styles.css` using electric yellow, hot pink, cyan, neon lime, signal orange, jet black borders, hard offset shadows, and Archivo Black / Space Grotesk / Space Mono typography.
- **Storefront (`/`)**: Scrolling ticker, hero section with custom collage artwork, 4-cards-per-row grid that switches card style every 8 cards, live thumbs-up/down voting with counts above the icons, click-to-open detail popout with multi-image gallery, and direct `BUY HERE` affiliate links.
- **Database & Seed Data**: Lovable Cloud connected with 4 tables (`categories` with 2 rows, `products` with 16 rows, `product_votes` with 1 active vote, `user_roles` with 1 verified admin). Row Level Security is enabled on all tables.
- **Auth & Admin (`/_authenticated/admin`, `/auth`, `/reset-password`)**: Email/password, Google, and Lovable sign-in are enabled. Verified admin access for `mplsmntowers@gmail.com` is active, with full product/category CRUD and multi-image uploads to a private `product-images` bucket served via `/api/public/media/$`.
- **Build Health**: Latest build is clean (`build OK`) and `public/robots.txt` already allows Googlebot, Bingbot, Twitterbot, and `facebookexternalhit`.

### Gaps, Security Notes & External Dependencies
- **Missing Capabilities**: Public member profiles/wishlists, permanent shareable product URLs with per-product social previews, comments/discussions/reactions, Share The Find graphic generator, global search, affiliate click/view analytics, retailers manager, editorial articles CMS, polls/quizzes/challenges, gamification/leaderboard, XML sitemap, and info/legal pages.
- **Security Improvements Needed**:
  - Expand `app_role` enum from `admin`/`user` to include `editor` and `moderator`, enforcing role checks server-side and in RLS on every new table.
  - Add rate-limiting / deduplication constraints on comments, reactions, reports, polls, quiz completions, and points so users cannot farm points or tamper with others' records.
  - Because workspace policy blocks public storage buckets, product photos, member avatars, and OG graphics will stay in private buckets and stream safely through validated public media endpoints (keeping them accessible to social crawlers without login).
- **External Dependencies & Boundaries**:
  - No retailer scraping: products are added manually, via CSV import, or authorized partner feeds.
  - Google AdSense placement controls can be built cleanly, though AdSense approval depends on Google's review.
  - Facebook Sharing Debugger verification requires publishing the app to its live URL so Meta's crawler can reach `/deals/$slug` and its OG image.

---

## 2. Phased Implementation Roadmap

Each phase preserves the exact Savers Haven Neo-Brutalist visual identity, existing database rows, and working storefront while shipping complete, tested functionality before moving to the next phase.

### Phase 1 — Discovery Pages, Retailers, Permanent Product URLs & Click/View Tracking
- **Goal**: Turn Savers Haven into a full multi-page deal discovery site with real outbound click tracking and admin-controlled homepage sections.
- **Pages Affected**: Expand `/` (Featured, Today's Deals, Trending, Popular, Recently Added, Editor's Picks, multiple card formats, admin-ordered sections); add `/deals`, `/deals/$slug`, `/categories`, `/categories/$slug`, `/trending`, `/today`, `/featured`, `/search`, `/about`, `/contact`, `/privacy`, `/terms`, `/affiliate-disclosure`.
- **Components Required**: Shared Neo-Brutalist header with mobile menu and global search bar, reusable footer, compact/featured/editorial product card variants, filter sidebar (price, category, retailer), breadcrumb bar, and outbound affiliate disclosure notice.
- **Database & Security**: Add `retailers`, `product_clicks`, `product_views`, `homepage_sections`, and `site_settings` tables; add `slug`, `retailer_id`, `is_featured`, `is_trending`, `is_editors_pick`, `promo_starts_at`, `promo_ends_at`, and `view_count` columns to `products`. Track clicks/views through validated server endpoints without exposing write access to `anon`.
- **Testing & Risks**: Verify all 16 existing products get clean slugs without overwriting data; test filters, search empty states, outbound click logging, and mobile nav responsiveness.

### Phase 2 — Public Member Accounts, Profiles, Favorites, Comments & Deal Submissions
- **Goal**: Open registration to shoppers while keeping Admin strictly gated, and enable community interaction on every product.
- **Pages Affected**: Update `/auth` (public signup + login), `/deals/$slug` (discussion area, reactions, save button); add `/members/$username`, `/profile` (edit profile, avatar upload, saved items, activity), `/saved` (favorites & wishlist collections), `/submit` (member deal submission form).
- **Components Required**: Member profile card/editor, avatar uploader, Save/Wishlist collection picker, threaded Product Comments & Replies (helpful likes, sort by most helpful/recent, pagination, report button), Product Question & Reaction widget ("Would you buy this?" — Love it / Want it / Not for me), Deal Submission form.
- **Database & Security**: Add `editor` and `moderator` to `app_role`; add `profiles` (auto-created on signup, private `avatars` bucket), `saved_products`, `wishlist_collections`, `product_comments`, `comment_likes`, `product_questions`, `product_reactions`, `deal_submissions`, and `content_reports`. Strict RLS so members edit/delete only their own content and never access admin tables.
- **Testing & Risks**: Test signup/profile trigger, avatar streaming, comment replies/likes/edit/delete permissions, duplicate reaction prevention, and moderation queue submission.

### Phase 3 — "SHARE THE FIND" Viral Sharing & Server-Rendered Social Previews
- **Goal**: Make every product effortlessly shareable to Facebook and mobile apps with unique product-specific previews and downloadable branded graphics.
- **Pages Affected**: `/deals/$slug`, `ProductDetailModal`, Admin Share Templates section; add server routes `/api/public/og/$slug` (1200x630 social preview image) and referral tracking.
- **Components Required**: "SHARE THE FIND" modal/bar (Share to Facebook, Copy Link, Native Mobile Share, Download Branded Graphic), live canvas/SVG graphic builder (Savers Haven branding, photo, title, price, question prompt, CTA), Admin template/style manager.
- **Database & Security**: Add `share_templates` and `share_events` tables; store selected question/template per product. Ensure `/deals/$slug` outputs product-specific `og:title`, `og:description`, `og:image` (1200x630), `og:url`, and canonical tags directly in SSR HTML without requiring login.
- **Testing & Risks**: Verify SSR HTML meta tags with `curl`, confirm 1200x630 image renders cleanly with no auth wall, test mobile Web Share fallback, and verify download PNG output.

### Phase 4 — Editorial Articles CMS & Technical SEO Foundation
- **Goal**: Launch a complete Neo-Brutalist blog/buying-guide publishing platform built for organic search traffic.
- **Pages Affected**: Add `/articles`, `/articles/$slug`, `/articles/category/$slug`, dynamic `/sitemap.xml` server route, and Trending/Latest Articles bands on `/`.
- **Components Required**: Editorial article layout (author info, publish/update dates, reading time, views, share bar, comments, related posts, affiliate disclosure), Admin rich article editor (slug, cover image, excerpt, tags, SEO title/description, OG image, canonical URL, draft/scheduled/published status, featured toggle).
- **Database & Security**: Add `article_categories`, `articles`, `article_tags`, `article_comments`, and `ad_placements`. RLS lets public read published/due articles only; `admin` and `editor` roles manage drafts and scheduling.
- **Testing & Risks**: Verify JSON-LD structured data (`Article`, `BreadcrumbList`, valid `Product` schema), XML sitemap generation, scheduled publish visibility, and article commenting.

### Phase 5 — Community Discussions, Polls, Quizzes, Challenges & Gamification
- **Goal**: Give members recurring reasons to return via interactive voting, quizzes, themed product challenges, and earned recognition.
- **Pages Affected**: Add `/community` (discussions + product challenges), `/polls`, `/quizzes`, `/leaderboard`, plus homepage widgets for Active Polls, Popular Discussions, and Featured Challenges.
- **Components Required**: Discussion thread list & composer with emoji reactions, interactive Poll cards with live percentage bars, multi-question Quiz runner with instant scoring and completion state, themed Product Challenge arena, Leaderboard & Member Badges/Levels showcase.
- **Database & Security**: Add `discussions`, `discussion_replies`, `polls`, `poll_options`, `poll_votes`, `quizzes`, `quiz_questions`, `quiz_attempts`, `challenges`, `challenge_entries`, `challenge_votes`, `member_points_ledger`, `badges`, `member_badges`, and `notifications`. Award points strictly via server-side logic / DB triggers with uniqueness constraints to block farming; clearly label points/badges as virtual engagement rewards.
- **Testing & Risks**: Test duplicate poll/challenge vote blocking, quiz scoring accuracy, point ledger integrity, and leaderboard ordering.

### Phase 6 — Expanded Admin Control Center & Real Analytics
- **Goal**: Unify all management, moderation, and real tracked performance analytics in `/_authenticated/admin`.
- **Pages Affected**: Expand `/_authenticated/admin` into a full Neo-Brutalist Control Center with role-based access (`admin`, `editor`, `moderator`).
- **Components Required**: Admin sidebar with Overview, Products, Categories, Retailers, Articles, Members & Roles, Discussions/Comments/Reports Moderation, Deal Submissions Queue, Polls, Quizzes, Challenges, Share Templates, Homepage Builder, Real Analytics dashboard (strictly real tracked views, affiliate clicks, votes, comments, signups — labeling unavailable visitor metrics honestly), SEO & Site Settings (including AdSense slot controls). Search, filters, pagination, and confirmation dialogs across all tables.
- **Database & Security**: Add server-side aggregation RPCs/functions for analytics; enforce role checks (`admin` for settings/roles, `editor` for content, `moderator` for reports/comments) inside every server function and RLS policy.
- **Testing & Risks**: Full end-to-end Playwright and unit-test verification across admin, moderator, member, and guest roles on desktop and mobile.

---

## 2a. Cross-Phase Requirements (Approved Additions)

1. **Product Discussions** (Phase 2, tied into Phase 1 product pages): every `/deals/$slug` page and the product popout get threaded comments, replies, helpful likes, member reactions, comment reporting, and a discussion count on each product card.
2. **Social Sharing Analytics** (Phase 3, reported in Phase 6): `share_events` records the product, share method (Facebook, copy link, native share, image download), and time. `referral_visits` records real inbound visits with source, using `?ref=` tags and the referrer header. Admin reports show share counts and actual visits separately, plus the products that bring in the most social traffic.
3. **Price History** (table added in Phase 1, hidden until there is data): `product_price_history` stores a dated price only when an admin saves a price change. The chart shows only when at least two real dated records exist. No past prices are made up or backfilled.
4. **Email Notifications** (Phase 2 settings, emails sent in Phase 5): `notification_preferences` lets each member opt in to emails about comment replies, discussion replies, and updates to saved products, with everything off by default. Emails go out only through Lovable's built-in email sending from a domain you own and verify, and only as one-to-one alerts. No marketing emails. Email sending waits until your domain is set up.
5. **Social Crawler Access** (Phase 3, checked again after publishing): product pages put their own Open Graph tags (title, description, a 1200×630 image, page URL, type, image size, canonical link) in the HTML the server sends. The test fetches the published product URLs and image addresses with no sign-in, using the Facebook crawler identity, then runs them through Meta's Sharing Debugger.
6. **Security** (every phase): no current Row Level Security rule gets weaker, and no private storage bucket becomes public. Images reach crawlers only through checked public image addresses that allow only safe file paths, block `..` path tricks, serve image files only, and reject anything else with a 404. Each phase ends with a security scan and a review of these image addresses.
7. **Administration** (every phase): new permission checks ship in the same phase as the feature they guard. Verified admin access for `mplsmntowers@gmail.com`, the setup that grants the admin role automatically, and the current admin role record are kept. Every phase tests what admins, members, and visitors can each do.
8. **Backup & Recovery** (before every migration): before each phase's database change, record how many rows each existing table has (products, categories, votes, user roles, uploaded images). You confirm a recent daily backup under **More → Database → Manage → Backups**, and you can take a full export (**More → Database → Manage → Settings → Export data**). Uploaded images are not part of database backups, so download them from **More → Storage**. Migrations only add things: no drops, no resets, no rewritten rows. After each migration, the row counts are checked against the recorded ones.

---

## 2b. Phase 1 Scope (Starting Now After Approval)

- Back up first: record current row counts and ask you to confirm a recent backup.
- Additive migration: tables `retailers`, `product_clicks`, `product_views`, `homepage_sections`, `site_settings`, `product_price_history`. New `products` columns `slug`, `retailer_id`, `is_featured`, `is_trending`, `is_editors_pick`, `promo_starts_at`, `promo_ends_at`, `view_count`, filled in for the 16 current products.
- Pages: an expanded `/` with sections the admin can order, plus `/deals`, `/deals/$slug`, `/categories`, `/categories/$slug`, `/trending`, `/today`, `/featured`, `/search`, `/about`, `/contact`, `/privacy`, `/terms`, `/affiliate-disclosure`. A shared header with a mobile menu and a footer.
- Outbound `BUY HERE` clicks go through a checked tracking address. Product views are counted on the server.
- Admin: retailer manager, product flags and promotion dates, homepage section order. All protected by an admin role check.
- Tests: unit tests for slugs, filters, and click tracking. Browser checks on desktop and mobile. Row counts checked again. Clean build. Then a stop so you can review before Phase 2.

---

## 3. Technical Architecture & Conventions

- **Stack**: Keep TanStack Start v1 (React 19, Vite, Tailwind CSS v4) + Lovable Cloud (PostgreSQL, Auth, Storage). No framework rewrite; all server logic uses `createServerFn` (`src/lib/*.functions.ts`) and public HTTP endpoints use TanStack server routes (`src/routes/api/public/*`).
- **Incremental Migrations**: Each phase adds its own additive SQL migration (`lov_database--migration`) with explicit `GRANT` statements and RLS policies on every table, preserving all existing rows (`categories`, `products`, `product_votes`, `user_roles`).
- **Execution Cadence**: Upon approval of this roadmap, we will begin with **Phase 1**, test every route, filter, click tracker, and build check thoroughly, and confirm before starting Phase 2.