# Phase 1 Plan — Discovery Pages, Retailers, Product Pages and Click/View Tracking

The six-phase roadmap you approved is still the blueprint. This plan covers Phase 1 only, and I will save the full roadmap in the project when work starts.

## Checks Before Any Change (done, no changes made)

| Check | Result |
|---|---|
| Categories | 2 rows |
| Products | 16 rows |
| Product votes | 1 row |
| User roles | 1 row |
| Admin account | `mplsmntowers@gmail.com`, email confirmed, role `admin`. The rule that grants admin on confirmation is active. |
| Uploaded images | The `product-images` storage bucket is private and holds 0 files. All 16 products use the 17 photos that ship with the app (16 product photos plus the hero collage). Nothing has been uploaded yet, so there are no stored files to protect today. |
| Latest backup | I can't read the backup list. Open **More → Database → Manage → Backups** and check the newest date (shown in UTC). Lovable Cloud keeps one backup per day for about 14 days. For an extra copy, use **More → Database → Manage → Settings → Export data**. |

**Hold point:** no database change runs until you confirm the backup date. Once you have, Phase 1 starts.

## Step 1 — Additive Database Changes

Nothing is dropped, reset or rewritten. Existing rows only gain the new columns, filled in once.

- New `retailers` table: name, website, affiliate program, notes, active flag. Anyone can view; only admins can change it.
- New columns on `products`: `slug` (unique, filled in from each of the 16 titles), `retailer_id` (optional), `is_featured`, `is_trending`, `is_editors_pick`, `promo_starts_at`, `promo_ends_at`, `view_count` (starts at 0). The current `merchant_name` stays as it is, and existing retailer names are copied into `retailers` and linked.
- New `product_clicks` and `product_views` tables: product, time, referrer, source tag, and an anonymous visitor key. Nobody can read or write them directly from the browser. Records go in only through checked server actions, and only admins see totals.
- New `homepage_sections` table: which section is shown, its order and its title. Anyone can view; only admins can change it. It starts with the sections that exist today, so the homepage looks the same.
- New `site_settings` table: admin-only settings as key/value pairs, including contact details for the Contact page.
- New `product_price_history` table: a dated price is saved only when an admin changes a price. No past prices are filled in, and nothing is shown until two real dated records exist.
- All current RLS rules stay exactly as they are. Every new table gets RLS and explicit grants. The image bucket stays private.

## Step 2 — Pages (same Neo-Brutalist look)

- A shared header with links to all pages, a search box and a mobile menu. A shared footer with links to About, Contact, Privacy, Terms and Affiliate Disclosure.
- `/` keeps today's design. Admins can show, hide and reorder sections: Featured, Today's Deals, Trending, Most Popular, Recently Added, Editor's Picks, and the category blocks (still 4 per row, still a new card style every 8 cards).
- `/deals` lists all deals with filters for category, retailer and price range, plus sorting. Filters live in the page address, with load-more.
- `/deals/$slug` is a permanent page for each product: gallery, details, voting, BUY HERE, breadcrumbs, affiliate notice, and its own page title and description. Social share images come later in Phase 3.
- `/categories` and `/categories/$slug` show categories and each category's deals.
- `/trending`, `/today` and `/featured` show curated lists driven by the admin flags and promotion dates.
- `/search` searches products, categories and retailers, with empty-state suggestions.
- `/about`, `/contact`, `/privacy`, `/terms` and `/affiliate-disclosure` are content pages. Their wording is placeholder text I'll write, marked for you to replace with your own.
- The product popout gains a "View full page" link.

## Step 3 — Tracking

- Every BUY HERE button points to `/go/$slug`. That page records the click on the server and sends the shopper on to the affiliate link stored for that product only, so it can't be used to redirect people elsewhere. The link opens in a new tab with `sponsored` marked.
- Product views are counted when a product page or popout opens, at most once per visitor per product per hour.

## Step 4 — Admin (server-side role checks)

- A new Retailers tab: add, edit, delete and search.
- The product form gains a retailer picker, featured / trending / editor's pick switches, and promotion start and end dates.
- A new Homepage tab: show or hide sections and reorder them.
- Clicks and views appear as real tracked numbers on each product.
- Every new server action checks the admin role on the server. Verified admin access stays the same.

## Step 5 — Testing and Stop

- Unit tests: slug creation, filter and search logic, promotion date windows, the click redirect allowing only stored links, and view throttling.
- Browser checks at desktop (1280px) and mobile (390px): every new page, every product page address, filters, search, a BUY HERE click being recorded, the view counter, retailer add/edit/delete, and homepage section controls.
- Recount the original tables (they should still be 2 / 16 / 1 / 1), confirm admin sign-in still works, run a clean build, and run a security scan plus a review of the new tables and the redirect.
- Stop and send you the Phase 1 report. Nothing from Phase 2 gets started.

## Technical Notes

- TanStack Start conventions: server functions in `src/lib/*.functions.ts` with `requireSupabaseAuth` and a `has_role` check; public endpoints under `src/routes/api/public/`. The `/go/$slug` redirect is a server route that looks up the stored URL.
- Route files: `deals.index.tsx`, `deals.$slug.tsx`, `categories.index.tsx`, `categories.$slug.tsx`, `trending.tsx`, `today.tsx`, `featured.tsx`, `search.tsx`, and the static pages. Each sets its own `head()` with a self-referencing canonical link.
- Slugs are filled in for existing rows inside the same migration (`UPDATE ... SET slug = ...` only where `slug IS NULL`). After that, `slug` is made `NOT NULL UNIQUE`.
