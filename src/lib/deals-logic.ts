import { z } from "zod";

export const CARD_STYLES = [
  "acid-block",
  "zine-cutout",
  "cyber-grid",
  "signal-poster",
] as const;

export type CardStyle = (typeof CARD_STYLES)[number];

export const CARDS_PER_ROW = 4;
export const CARDS_PER_BLOCK = 8;

export const HOMEPAGE_SECTION_KEYS = [
  "category_blocks",
  "featured",
  "todays_deals",
  "trending",
  "most_popular",
  "recently_added",
  "editors_picks",
] as const;

export type HomepageSectionKey = (typeof HOMEPAGE_SECTION_KEYS)[number];

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  tagline: string;
  card_style: CardStyle;
  sort_order: number;
}

export interface RetailerItem {
  id: string;
  name: string;
  slug: string;
  website_url: string | null;
  affiliate_program: string;
  notes: string;
  is_active: boolean;
  created_at: string;
}

export interface HomepageSectionItem {
  id: string;
  section_key: HomepageSectionKey;
  title: string;
  subtitle: string;
  is_visible: boolean;
  sort_order: number;
}

export interface PriceHistoryEntry {
  id: string;
  price_display: string;
  original_price_display: string | null;
  price_cents: number | null;
  recorded_at: string;
}

export interface ProductItem {
  id: string;
  slug: string;
  category_id: string;
  retailer_id: string | null;
  title: string;
  short_description: string;
  full_description: string;
  price_display: string;
  original_price_display: string | null;
  badge_text: string | null;
  merchant_name: string;
  affiliate_url: string;
  primary_image_url: string;
  gallery_images: string[];
  thumbs_up: number;
  thumbs_down: number;
  view_count: number;
  click_count: number;
  is_featured: boolean;
  is_trending: boolean;
  is_editors_pick: boolean;
  promo_starts_at: string | null;
  promo_ends_at: string | null;
  sort_order: number;
  is_published: boolean;
  created_at: string;
}

export interface DisplayCategoryBlock {
  blockId: string;
  categoryId: string;
  name: string;
  slug: string;
  tagline: string;
  cardStyle: CardStyle;
  chunkIndex: number;
  totalChunks: number;
  products: ProductItem[];
}

export function normalizeCardStyle(value: string): CardStyle {
  if ((CARD_STYLES as readonly string[]).includes(value)) {
    return value as CardStyle;
  }
  return "acid-block";
}

export function isValidAffiliateUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function isValidImageRef(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("asset:") || trimmed.startsWith("storage:")) {
    return trimmed.length > 8;
  }
  return isValidAffiliateUrl(trimmed);
}

export function getWinningVote(thumbsUp: number, thumbsDown: number): "up" | "down" | "tie" {
  if (thumbsUp > thumbsDown) return "up";
  if (thumbsDown > thumbsUp) return "down";
  return "tie";
}

export function slugifyCategory(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function slugifyProduct(title: string): string {
  const base = slugifyCategory(title);
  return base || "deal";
}

export function parsePriceValue(display: string | null | undefined): number | null {
  if (!display) return null;
  const cleaned = display.replace(/[^0-9.]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function computeDiscountPercent(
  priceDisplay: string,
  originalPriceDisplay: string | null | undefined,
): number | null {
  const current = parsePriceValue(priceDisplay);
  const original = parsePriceValue(originalPriceDisplay);
  if (current === null || original === null || original <= 0 || current >= original) return null;
  const pct = Math.round(((original - current) / original) * 100);
  return pct > 0 && pct < 100 ? pct : null;
}

export function isPromoActive(
  product: Pick<ProductItem, "promo_starts_at" | "promo_ends_at">,
  now: Date = new Date(),
): boolean {
  const nowMs = now.getTime();
  if (product.promo_starts_at) {
    const startMs = Date.parse(product.promo_starts_at);
    if (Number.isFinite(startMs) && nowMs < startMs) return false;
  }
  if (product.promo_ends_at) {
    const endMs = Date.parse(product.promo_ends_at);
    if (Number.isFinite(endMs) && nowMs > endMs) return false;
  }
  return true;
}

export function hasScheduledPromo(
  product: Pick<ProductItem, "promo_starts_at" | "promo_ends_at">,
  now: Date = new Date(),
): boolean {
  return Boolean((product.promo_starts_at || product.promo_ends_at) && isPromoActive(product, now));
}

export function getOutboundAffiliateHref(slug: string, source?: string): string {
  const safeSlug = encodeURIComponent(slug);
  return source ? `/go/${safeSlug}?src=${encodeURIComponent(source)}` : `/go/${safeSlug}`;
}

export type DealSortOption = "featured" | "popular" | "newest" | "price-asc" | "price-desc";

export interface DealFilterOptions {
  query?: string;
  categorySlug?: string;
  retailerSlug?: string;
  minPrice?: number | null;
  maxPrice?: number | null;
  sort?: DealSortOption;
}

export function filterAndSortProducts(
  products: ProductItem[],
  categories: CategoryItem[],
  retailers: RetailerItem[],
  options: DealFilterOptions,
): ProductItem[] {
  const catIdBySlug = new Map(categories.map((c) => [c.slug, c.id]));
  const retIdBySlug = new Map(retailers.map((r) => [r.slug, r.id]));
  const targetCatId = options.categorySlug ? catIdBySlug.get(options.categorySlug) : undefined;
  const targetRetId = options.retailerSlug ? retIdBySlug.get(options.retailerSlug) : undefined;
  const q = (options.query ?? "").trim().toLowerCase();

  const filtered = products.filter((p) => {
    if (!p.is_published) return false;
    if (options.categorySlug && p.category_id !== targetCatId) return false;
    if (options.retailerSlug) {
      const matchesRetailerId = targetRetId ? p.retailer_id === targetRetId : false;
      const matchesMerchantSlug = slugifyCategory(p.merchant_name) === options.retailerSlug;
      if (!matchesRetailerId && !matchesMerchantSlug) return false;
    }
    if (q) {
      const haystack =
        `${p.title} ${p.short_description} ${p.full_description} ${p.merchant_name} ${p.badge_text ?? ""}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    const numericPrice = parsePriceValue(p.price_display);
    if (options.minPrice != null && (numericPrice === null || numericPrice < options.minPrice)) {
      return false;
    }
    if (options.maxPrice != null && (numericPrice === null || numericPrice > options.maxPrice)) {
      return false;
    }
    return true;
  });

  const sort = options.sort ?? "featured";
  return [...filtered].sort((a, b) => {
    if (sort === "popular") return b.thumbs_up - a.thumbs_up || a.sort_order - b.sort_order;
    if (sort === "newest") return Date.parse(b.created_at) - Date.parse(a.created_at);
    if (sort === "price-asc") {
      const pa = parsePriceValue(a.price_display) ?? Number.POSITIVE_INFINITY;
      const pb = parsePriceValue(b.price_display) ?? Number.POSITIVE_INFINITY;
      return pa - pb;
    }
    if (sort === "price-desc") {
      const pa = parsePriceValue(a.price_display) ?? -1;
      const pb = parsePriceValue(b.price_display) ?? -1;
      return pb - pa;
    }
    // featured default: flagged first, then sort_order
    const fa = Number(a.is_featured) * 2 + Number(a.is_trending);
    const fb = Number(b.is_featured) * 2 + Number(b.is_trending);
    if (fb !== fa) return fb - fa;
    return a.sort_order - b.sort_order || b.thumbs_up - a.thumbs_up;
  });
}

export function searchCatalog(
  rawQuery: string,
  products: ProductItem[],
  categories: CategoryItem[],
  retailers: RetailerItem[],
) {
  const q = rawQuery.trim().toLowerCase();
  if (!q) {
    return {
      products: [] as ProductItem[],
      categories: [] as CategoryItem[],
      retailers: [] as RetailerItem[],
    };
  }
  return {
    products: filterAndSortProducts(products, categories, retailers, { query: q }),
    categories: categories.filter(
      (c) => c.name.toLowerCase().includes(q) || c.tagline.toLowerCase().includes(q),
    ),
    retailers: retailers.filter(
      (r) =>
        r.is_active &&
        (r.name.toLowerCase().includes(q) || r.affiliate_program.toLowerCase().includes(q)),
    ),
  };
}

export function selectCuratedProducts(
  kind: Exclude<HomepageSectionKey, "category_blocks">,
  products: ProductItem[],
  now: Date = new Date(),
): ProductItem[] {
  const published = products.filter((p) => p.is_published);
  if (kind === "featured") {
    const flagged = published.filter((p) => p.is_featured);
    return flagged.length > 0
      ? flagged
      : [...published].sort((a, b) => b.thumbs_up - a.thumbs_up).slice(0, 4);
  }
  if (kind === "trending") {
    return [...published]
      .sort((a, b) => Number(b.is_trending) - Number(a.is_trending) || b.thumbs_up - a.thumbs_up)
      .slice(0, 8);
  }
  if (kind === "todays_deals") {
    const activePromos = published.filter((p) => hasScheduledPromo(p, now));
    if (activePromos.length > 0) return activePromos;
    return [...published]
      .sort((a, b) => {
        const da = computeDiscountPercent(a.price_display, a.original_price_display) ?? 0;
        const db = computeDiscountPercent(b.price_display, b.original_price_display) ?? 0;
        return db - da || Date.parse(b.created_at) - Date.parse(a.created_at);
      })
      .slice(0, 8);
  }
  if (kind === "most_popular") {
    return [...published].sort((a, b) => b.thumbs_up - a.thumbs_up).slice(0, 8);
  }
  if (kind === "recently_added") {
    return [...published]
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .slice(0, 8);
  }
  const picks = published.filter((p) => p.is_editors_pick);
  return picks.length > 0
    ? picks
    : [...published].sort((a, b) => b.thumbs_up - a.thumbs_up).slice(0, 4);
}

export function buildCategoryBlocks(
  categories: CategoryItem[],
  products: ProductItem[],
): DisplayCategoryBlock[] {
  const sortedCategories = [...categories].sort((a, b) => a.sort_order - b.sort_order);
  const blocks: DisplayCategoryBlock[] = [];
  let lastStyle: CardStyle | null = null;

  for (const cat of sortedCategories) {
    const catProducts = products
      .filter((p) => p.category_id === cat.id && p.is_published)
      .sort((a, b) => a.sort_order - b.sort_order);

    if (catProducts.length === 0) continue;

    const totalChunks = Math.ceil(catProducts.length / CARDS_PER_BLOCK);
    const baseStyleIdx = CARD_STYLES.indexOf(normalizeCardStyle(cat.card_style));

    for (let chunk = 0; chunk < totalChunks; chunk += 1) {
      const slice = catProducts.slice(chunk * CARDS_PER_BLOCK, (chunk + 1) * CARDS_PER_BLOCK);
      let styleIdx = (baseStyleIdx + chunk) % CARD_STYLES.length;
      let chosenStyle = CARD_STYLES[styleIdx] ?? "acid-block";

      if (chosenStyle === lastStyle) {
        styleIdx = (styleIdx + 1) % CARD_STYLES.length;
        chosenStyle = CARD_STYLES[styleIdx] ?? "zine-cutout";
      }

      lastStyle = chosenStyle;
      blocks.push({
        blockId: totalChunks > 1 ? `${cat.id}-chunk-${chunk + 1}` : cat.id,
        categoryId: cat.id,
        name: totalChunks > 1 ? `${cat.name} // DROP ${chunk + 1}` : cat.name,
        slug: cat.slug,
        tagline: cat.tagline,
        cardStyle: chosenStyle,
        chunkIndex: chunk,
        totalChunks,
        products: slice,
      });
    }
  }

  return blocks;
}

export const voteInputSchema = z.object({
  productId: z.string().uuid(),
  voterKey: z.string().trim().min(8).max(128),
  voteType: z.enum(["up", "down"]),
});

export const productInputSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z
    .string()
    .trim()
    .max(140)
    .regex(/^[a-z0-9-]*$/, "Slug can only contain lowercase letters, numbers, and hyphens")
    .optional(),
  category_id: z.string().uuid("Pick a category"),
  retailer_id: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(2, "Title is required").max(120, "Title is too long"),
  short_description: z
    .string()
    .trim()
    .min(5, "Short description is required")
    .max(220, "Keep card description under 220 characters"),
  full_description: z
    .string()
    .trim()
    .min(10, "Detailed description is required")
    .max(2000, "Description is too long"),
  price_display: z.string().trim().min(1, "Sale price is required").max(24),
  original_price_display: z.string().trim().max(24).nullable().optional(),
  badge_text: z.string().trim().max(32).nullable().optional(),
  merchant_name: z.string().trim().min(1, "Store name is required").max(60),
  affiliate_url: z
    .string()
    .trim()
    .refine(isValidAffiliateUrl, "Enter a valid http:// or https:// affiliate link"),
  primary_image_url: z
    .string()
    .trim()
    .refine(isValidImageRef, "Upload a primary image or enter a valid image URL"),
  gallery_images: z
    .array(z.string().trim().refine(isValidImageRef, "Invalid gallery image"))
    .max(8)
    .default([]),
  sort_order: z.number().int().min(0).max(9999).default(0),
  is_published: z.boolean().default(true),
  is_featured: z.boolean().default(false),
  is_trending: z.boolean().default(false),
  is_editors_pick: z.boolean().default(false),
  promo_starts_at: z.string().trim().nullable().optional(),
  promo_ends_at: z.string().trim().nullable().optional(),
});

export type ProductInput = z.infer<typeof productInputSchema>;

export const retailerInputSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, "Retailer name is required").max(80),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug must use lowercase letters, numbers, and hyphens"),
  website_url: z
    .string()
    .trim()
    .refine((v) => v === "" || isValidAffiliateUrl(v), "Enter a valid http:// or https:// website")
    .nullable()
    .optional(),
  affiliate_program: z.string().trim().max(120).default(""),
  notes: z.string().trim().max(500).default(""),
  is_active: z.boolean().default(true),
});

export type RetailerInput = z.infer<typeof retailerInputSchema>;

export const homepageSectionsUpdateSchema = z.array(
  z.object({
    id: z.string().uuid(),
    title: z.string().trim().min(2).max(80),
    subtitle: z.string().trim().max(160),
    is_visible: z.boolean(),
    sort_order: z.number().int().min(0).max(100),
  }),
);

export type HomepageSectionsUpdateInput = z.infer<typeof homepageSectionsUpdateSchema>;

export const categoryInputSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, "Category name is required").max(60),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9-]+$/, "Slug must use lowercase letters, numbers, and hyphens"),
  tagline: z.string().trim().max(140).default(""),
  card_style: z.enum(CARD_STYLES).default("acid-block"),
  sort_order: z.number().int().min(0).max(999).default(0),
});

export type CategoryInput = z.infer<typeof categoryInputSchema>;