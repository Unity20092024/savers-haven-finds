# Savers Haven Roadmap

- [ ] Enable auth providers (Email/Password, Google, Lovable) and create `product-images` storage bucket
- [ ] Run database migration for `user_roles`, `categories`, `products`, `product_votes`, admin auto-role trigger for verified `mplsmntowers@gmail.com`, voting RPC, RLS policies, and initial 16 deals across 2 styled categories
- [ ] Generate cohesive Neo-Brutalist studio product imagery in `src/assets/products/`
- [ ] Build Neo-Brutalist design system in `src/styles.css` and fonts/metadata in `src/routes/__root.tsx`
- [ ] Build server functions for catalog, voting, and admin CRUD (`src/lib/deals.functions.ts`)
- [ ] Build storefront (`src/routes/index.tsx`) with 4-per-row grid, distinct category card styles every 8 cards, live thumbs up/down voting (numbers above thumbs), BUY HERE affiliate links, and multi-image product detail popout
- [ ] Build Auth (`/auth`, `/reset-password`) and protected Admin Dashboard (`/_authenticated/admin`) with image upload, product CRUD, and category management
- [ ] Add unit tests for voting/chunking/validation rules, verify in browser with Playwright, and commit changes
