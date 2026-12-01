# Savers Haven — Master 6-Phase Roadmap

## Active: Phase 0 — Independent infrastructure

- [ ] Verify catalog restoration, independent Supabase Auth and storage, and a Cloudflare Workers build.
- [ ] Review the Phase 0 pull request and test report before switching traffic or starting Phase 1.

## Approved next: Phase 1 — Discovery Pages, Retailers, Product Pages & Tracking
- [ ] Additive DB migration (`retailers`, `product_clicks`, `product_views`, `homepage_sections`, `site_settings`, `product_price_history`, `products` additive columns + slug backfill + tracking RPCs)
- [ ] Shared Neo-Brutalist Header (with mobile menu + search bar) & Footer
- [ ] Server functions & pure logic for discovery, filters, search, views, retailers, homepage sections
- [ ] Server route `/go/$slug` for validated outbound affiliate click tracking & redirect
- [ ] Storefront routes: expanded `/`, `/deals`, `/deals/$slug`, `/categories`, `/categories/$slug`, `/trending`, `/today`, `/featured`, `/search`
- [ ] Info/Legal pages: `/about`, `/contact`, `/privacy`, `/terms`, `/affiliate-disclosure`
- [ ] Product popout "View full page" link + view tracking
- [ ] Admin Dashboard Phase 1 upgrades: Retailers tab, Homepage Sections tab, Product flags/retailer/promo fields, real clicks & views counts
- [ ] Unit tests + Desktop (1280px) & Mobile (390px) Playwright verification + row-count verification + security scan + clean build + STOP for user review

## Upcoming Phases (Do NOT start until approved)
- [ ] Phase 2 — Public Member Accounts, Profiles, Favorites/Wishlists, Product Discussions & Reactions, Deal Submissions
- [ ] Phase 3 — "SHARE THE FIND" Viral Sharing, 1200x630 SSR Social Previews & Sharing Analytics
- [ ] Phase 4 — Editorial Articles CMS & Technical SEO (Sitemap, JSON-LD, AdSense controls)
- [ ] Phase 5 — Community Discussions, Polls, Quizzes, Challenges, Gamification & Email Notifications
- [ ] Phase 6 — Expanded Admin Control Center & Real Analytics
