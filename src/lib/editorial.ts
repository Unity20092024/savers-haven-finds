import { z } from "zod";
import {
  HOMEPAGE_SECTION_KEYS,
  type HomepageSectionItem,
  type ProductItem,
  selectCuratedProducts,
} from "./deals-logic";
import { isAnnouncementDestination, marqueeColors } from "./marquee";

export const editorialLayouts = [
  "featured",
  "mosaic",
  "compact",
  "horizontal",
  "mixed",
  "scroll",
  "categories",
  "slider",
  "ranked",
] as const;
export const imageShapes = [
  "rectangle",
  "square",
  "rounded",
  "parallelogram",
  "trapezoid",
  "clipped",
  "angled",
] as const;
export const imageRatios = ["1:1", "5:4", "4:3", "16:9"] as const;
export const artOptions = [
  "fire",
  "trending",
  "lightning",
  "shopping-bag",
  "heart",
  "smile",
  "gift",
  "editors-pick",
  "new-find",
  "hot-deal",
  "price-drop",
  "limited",
  "community-favorite",
  "discount",
  "best-seller",
] as const;
export const headingStyles = ["open", "rule", "label", "banner"] as const;
export const borderIntensities = ["none", "fine", "bold"] as const;
export const sectionSpacings = ["compact", "standard", "roomy"] as const;
export const accentColors = ["yellow", "pink", "cyan", "lime", "orange"] as const;

const image = z
  .string()
  .trim()
  .max(1200)
  .refine(
    (value) =>
      !value ||
      /^storage:products\/editorial\/[a-f0-9-]{36}\.(jpg|png|webp|gif|avif)$/.test(value) ||
      (value.startsWith("https://") && isAnnouncementDestination(value)),
    "Use an HTTPS image URL or an uploaded image.",
  );

const target = z.string().trim().max(1000).refine(isAnnouncementDestination);
const sectionSchema = z.object({
  title: z.string().trim().min(1).max(80),
  subtitle: z.string().trim().max(160),
  word: z.string().trim().max(24),
  wordColor: z.enum(marqueeColors).default("ink"),
  opacity: z.number().int().min(0).max(45),
  headingStyle: z.enum(headingStyles).default("open"),
  border: z.enum(borderIntensities).default("fine"),
  spacing: z.enum(sectionSpacings).default("standard"),
  alignment: z.enum(["left", "center", "right"]),
  accent: z.enum(accentColors),
  background: z.enum(marqueeColors),
  visible: z.boolean(),
  order: z.number().int().min(0).max(100),
  layout: z.enum(editorialLayouts),
  shape: z.enum(imageShapes),
  ratio: z.enum(imageRatios),
  limit: z.number().int().min(1).max(24),
  seeAll: target,
  source: z.enum([...HOMEPAGE_SECTION_KEYS, "all"]),
  ordering: z.enum(["automatic", "manual"]),
  featured: z.array(z.uuid()).max(24),
  art: z.enum(artOptions).or(z.literal("")),
  artUrl: image,
  artPosition: z.enum(["left", "right"]),
  artSize: z.number().int().min(24).max(100),
});
export const homepageDesignSchema = z.object({
  sections: z.partialRecord(z.enum(HOMEPAGE_SECTION_KEYS), sectionSchema),
  contactEmail: z.email().or(z.literal("")).default(""),
  categories: z.record(
    z.uuid(),
    z.object({
      color: z.enum(accentColors),
      image: image,
    }),
  ),
});
export type HomepageDesign = z.infer<typeof homepageDesignSchema>;
export type SectionDesign = z.infer<typeof sectionSchema>;

const defaults = {
  featured: [
    "Featured Discoveries",
    "DISCOVER",
    "mosaic",
    "yellow",
    "/featured",
    3,
    0,
    "rectangle",
    "open",
  ],
  trending: [
    "Hot Finds",
    "TRENDING",
    "horizontal",
    "lime",
    "/trending",
    3,
    10,
    "parallelogram",
    "rule",
  ],
  most_popular: ["More Finds", "EXPLORE", "compact", "pink", "/deals", 2, 20, "trapezoid", "open"],
  category_blocks: [
    "Shop by Category",
    "BROWSE",
    "categories",
    "cyan",
    "/categories",
    4,
    30,
    "rectangle",
    "label",
  ],
  editors_picks: [
    "In the Spotlight",
    "SPOTLIGHT",
    "featured",
    "orange",
    "/featured",
    1,
    40,
    "rectangle",
    "open",
  ],
  recently_added: [
    "Fresh Finds",
    "NEW FINDS",
    "scroll",
    "yellow",
    "/deals?sort=newest",
    3,
    50,
    "rectangle",
    "rule",
  ],
  todays_deals: [
    "Today's Deals",
    "SAVINGS",
    "horizontal",
    "cyan",
    "/today",
    3,
    60,
    "angled",
    "rule",
  ],
} as const;

export function sectionDefaults(section: HomepageSectionItem): SectionDesign {
  const [title, word, layout, accent, seeAll, limit, order, shape, headingStyle] =
    defaults[section.section_key];
  return {
    title,
    subtitle: "",
    word,
    wordColor: accent,
    opacity: 32,
    headingStyle,
    border: "fine",
    spacing: "standard",
    alignment: "left",
    accent,
    background: "paper",
    visible: section.section_key !== "todays_deals" || section.is_visible,
    order,
    layout,
    shape,
    ratio: layout === "featured" ? "5:4" : "16:9",
    limit,
    seeAll,
    source: section.section_key === "most_popular" ? "all" : section.section_key,
    ordering: "automatic",
    featured: [],
    art: "",
    artUrl: "",
    artPosition: "right",
    artSize: 56,
  };
}

export function readDesign(value: unknown): HomepageDesign {
  const result = homepageDesignSchema.safeParse(value);
  return result.success ? result.data : { sections: {}, categories: {}, contactEmail: "" };
}

export function designProducts(design: SectionDesign, products: ProductItem[]) {
  const published = products.filter((product) => product.is_published);
  if (design.ordering === "manual") {
    const byId = new Map(published.map((product) => [product.id, product]));
    return [...new Set(design.featured)].flatMap((id) => byId.get(id) ?? []).slice(0, design.limit);
  }
  return (
    design.source === "all" || design.source === "category_blocks"
      ? published
      : selectCuratedProducts(design.source, published)
  ).slice(0, design.limit);
}

export function planHomepage(
  sections: HomepageSectionItem[],
  saved: HomepageDesign,
  products: ProductItem[],
) {
  const published = products.filter((product) => product.is_published);
  const ordered = HOMEPAGE_SECTION_KEYS.flatMap((key) => {
    const row = sections.find((section) => section.section_key === key);
    const design = saved.sections[key] ?? (row ? sectionDefaults(row) : undefined);
    return design?.visible ? [{ key, design }] : [];
  }).sort((a, b) => a.design.order - b.design.order);

  // Reserve explicitly selected products for manual sections before filling automatic ones.
  const manualItems = new Map<(typeof ordered)[number]["key"], ProductItem[]>();
  const used = new Set<string>();
  for (const { key, design } of ordered) {
    if (design.layout === "categories" || design.ordering !== "manual") continue;
    const items = designProducts(
      design,
      published.filter(({ id }) => !used.has(id)),
    );
    manualItems.set(key, items);
    for (const { id } of items) used.add(id);
  }

  return ordered.map(({ key, design }) => {
    if (design.layout === "categories") return { key, design, items: [] };
    const manual = manualItems.get(key);
    if (manual) return { key, design, items: manual };

    const items = designProducts(
      design,
      published.filter(({ id }) => !used.has(id)),
    );
    for (const { id } of items) used.add(id);
    return { key, design, items };
  });
}
