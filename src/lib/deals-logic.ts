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

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  tagline: string;
  card_style: CardStyle;
  sort_order: number;
}

export interface ProductItem {
  id: string;
  category_id: string;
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
  category_id: z.string().uuid("Pick a category"),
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
});

export type ProductInput = z.infer<typeof productInputSchema>;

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