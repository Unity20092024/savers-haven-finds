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
  opacity: z.number().int().min(0).max(30),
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
  category_blocks: ["BROWSE", "categories", "pink", "/categories"],
  featured: ["DISCOVER", "featured", "yellow", "/featured"],
  todays_deals: ["SAVINGS", "horizontal", "cyan", "/today"],
  trending: ["TRENDING", "compact", "lime", "/trending"],
  most_popular: ["FAVORITES", "ranked", "pink", "/deals?sort=popular"],
  recently_added: ["NEW", "scroll", "cyan", "/deals?sort=newest"],
  editors_picks: ["PICKS", "mosaic", "orange", "/featured"],
} as const;

export function sectionDefaults(section: HomepageSectionItem): SectionDesign {
  const [word, layout, accent, seeAll] = defaults[section.section_key];
  return {
    title: section.title,
    subtitle: section.subtitle,
    word,
    wordColor: "ink",
    opacity: 14,
    alignment: "left",
    accent,
    background: "paper",
    visible:
      section.is_visible ||
      section.section_key === "featured" ||
      section.section_key === "trending",
    order:
      section.section_key === "featured"
        ? 0
        : section.section_key === "trending"
          ? 1
          : Math.min(100, section.sort_order + 10),
    layout,
    shape: layout === "compact" ? "parallelogram" : "rectangle",
    ratio: "5:4",
    limit: layout === "featured" ? 1 : 8,
    seeAll,
    source: section.section_key,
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
