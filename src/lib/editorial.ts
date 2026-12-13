import { readableColor } from "./articles";
import { z } from "zod";
import { adPlacementSchema, homeArticleSectionSchema } from "./homepage-editorial";
import { cardAppearanceSchema, cardStickers } from "./card-appearance";
import { defaultRanking, rankingSchema, scoreEngagement, type RankingSettings } from "./engagement";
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
  "circle",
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

export const homepageDesignKeys = [...HOMEPAGE_SECTION_KEYS, "hot"] as const;
export type HomepageDesignKey = (typeof homepageDesignKeys)[number];
export const hotHomepageSection = {
  id: "hot",
  section_key: "hot",
  title: "What's Hot",
  subtitle: "",
  is_visible: true,
  sort_order: 35,
} as const;
export const buyLabelSchema = z.string().trim().min(1).max(28);
export const defaultBuyLabel = "BUY HERE";
export const sectionColors = [...marqueeColors, "red"] as const;

const target = z.string().trim().max(1000).refine(isAnnouncementDestination);
export const sectionPalette = {
  ink: "#19181e",
  paper: "#fffdf8",
  yellow: "#f5ff00",
  pink: "#ff329e",
  cyan: "#16d8ee",
  lime: "#c5ff00",
  orange: "#ff680f",
  red: "#ff2525",
} as const;
const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const sectionPaintSchema = z.object({
  section: hex.optional(),
  card: hex.optional(),
  heading: hex.optional(),
  text: hex.optional(),
  link: hex.optional(),
  word: hex.optional(),
  border: hex.optional(),
  shadow: hex.optional(),
  borderWidth: z.number().int().min(0).max(8).optional(),
  shadowDepth: z.number().int().min(0).max(12).optional(),
  wordSize: z.number().int().min(35).max(180).optional(),
});
export type SectionPaint = z.infer<typeof sectionPaintSchema>;

export const cardRefinements = [
  "signature",
  "medium",
  "compact",
  "spotlight",
  "tilted",
  "photo",
  "open-photo",
  "mini",
] as const;
export type CardRefinement = (typeof cardRefinements)[number];
export const editorialSurfaces = {
  foundation: "#121116",
  charcoal: "#211F29",
  plum: "#30243F",
  midnight: "#24223F",
} as const;

const sectionSchema = z.object({
  paint: sectionPaintSchema.optional(),
  cardRefinement: z.enum(cardRefinements).optional(),
  presentation: z.enum(["enclosed", "open-photos", "open-comparison"]).optional(),
  editorialSurface: z.enum(["foundation", "charcoal", "plum", "midnight"]).optional(),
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
  background: z.enum(sectionColors),
  visible: z.boolean(),
  order: z.number().int().min(0).max(100),
  layout: z.enum(editorialLayouts),
  shape: z.enum(imageShapes),
  ratio: z.enum(imageRatios),
  limit: z.number().int().min(1).max(24),
  seeAll: target,
  source: z.enum([...homepageDesignKeys, "all"]),
  ordering: z.enum(["automatic", "manual"]),
  featured: z.array(z.uuid()).max(24),
  art: z.enum(artOptions).or(z.literal("")),
  artUrl: image,
  artPosition: z.enum(["left", "right"]),
  artSize: z.number().int().min(24).max(100),
  cornerSticker: z.enum(cardStickers).default(""),
  topicBadges: z.boolean().default(false),
  foreground: z.enum(["auto", "ink", "paper"]).default("auto"),
  cardSize: z.enum(["auto", "small", "medium", "large"]).default("auto"),
  columns: z.number().int().min(2).max(6).optional(),
  cornerSize: z.number().int().min(24).max(96).optional(),
});
export const discoveryCollectionKeys = [
  "for-them",
  "under-25",
  "home-finds",
  "just-because",
] as const;
export const defaultDiscoveryCollections = {
  "for-them": {
    title: "For them.",
    subtitle: "People you love.",
    color: "cyan",
    href: "/featured",
    image: "",
  },
  "under-25": {
    title: "Under $25.",
    subtitle: "Small price. Big excitement.",
    color: "orange",
    href: "/search?max=25&sort=price-asc",
    image: "",
  },
  "home-finds": {
    title: "Home finds.",
    subtitle: "Make it yours.",
    color: "lime",
    href: "/categories",
    image: "",
  },
  "just-because": {
    title: "Just because.",
    subtitle: "No occasion needed.",
    color: "pink",
    href: "/deals",
    image: "",
  },
} as const;

export const editorialPromotionKeys = [
  "unpicky",
  "under-25",
  "just-dropped",
  "trending",
  "gift-intro",
  "lighting",
  "kitchen",
  "gifts",
] as const;
export type EditorialPromotionKey = (typeof editorialPromotionKeys)[number];

const editorialPromotionSchema = z.object({
  title: z.string().trim().min(1).max(52),
  subtitle: z.string().trim().max(92),
  color: z.enum(accentColors),
  href: target.min(1),
  image,
  visible: z.boolean(),
  order: z.number().int().min(0).max(100),
});
export type EditorialPromotion = z.infer<typeof editorialPromotionSchema>;

export const defaultEditorialPromotions = {
  unpicky: {
    title: "For the unpicky.",
    subtitle: "Cool gifts for every kind of weirdo.",
    color: "pink",
    href: "/categories",
    art: "duck",
    action: "Explore",
    order: 10,
  },
  "under-25": {
    title: "Under $25.",
    subtitle: "Big personality. Small price tag.",
    color: "cyan",
    href: "/search?max=25&sort=price-asc",
    art: "cat",
    action: "Shop now",
    order: 20,
  },
  "just-dropped": {
    title: "Just dropped.",
    subtitle: "New finds. Same great taste.",
    color: "lime",
    href: "/search?sort=newest",
    art: "crate",
    action: "See what’s new",
    order: 30,
  },
  trending: {
    title: "Trending finds.",
    subtitle: "See what everyone’s talking about.",
    color: "cyan",
    href: "/trending",
    art: "trending-handheld",
    action: "Explore now",
    order: 40,
  },
  "gift-intro": {
    title: "Gifts worth talking about.",
    subtitle: "Unique finds. Real people. Brighter days.",
    color: "yellow",
    href: "/featured",
    art: "",
    action: "Explore the finds",
    order: 10,
  },
  lighting: {
    title: "Light it up",
    subtitle: "Bright ideas live here",
    color: "cyan",
    href: "/search?q=light",
    art: "wavy-lamp",
    action: "",
    order: 20,
  },
  kitchen: {
    title: "Kitchen finds",
    subtitle: "Small appliances, big joy",
    color: "orange",
    href: "/categories",
    art: "waffle",
    action: "",
    order: 30,
  },
  gifts: {
    title: "Discover gifts",
    subtitle: "Carry more good things",
    color: "pink",
    href: "/featured",
    art: "tote",
    action: "",
    order: 40,
  },
} as const satisfies Record<
  EditorialPromotionKey,
  Omit<EditorialPromotion, "image" | "visible"> & { art: string; action: string }
>;

export function getEditorialPromotion(id: EditorialPromotionKey, saved?: EditorialPromotion) {
  return { image: "", visible: true, ...defaultEditorialPromotions[id], ...saved };
}

const discoveryCollectionSchema = z.object({
  title: z.string().trim().min(1).max(44),
  subtitle: z.string().trim().max(70),
  color: z.enum(accentColors),
  href: target.min(1),
  image,
});

export const homepageDesignSchema = z.object({
  sections: z.partialRecord(z.enum(homepageDesignKeys), sectionSchema),
  articleSections: z.array(homeArticleSectionSchema).max(12).optional(),
  ads: z.array(adPlacementSchema).max(20).optional(),
  ranking: rankingSchema.optional(),
  buyLabel: buyLabelSchema.optional(),
  productBuyLabels: z.record(z.uuid(), buyLabelSchema).optional(),
  productAppearance: z.record(z.uuid(), cardAppearanceSchema).optional(),
  categoryAppearance: z.record(z.uuid(), cardAppearanceSchema).optional(),
  editorialPromotions: z
    .partialRecord(z.enum(editorialPromotionKeys), editorialPromotionSchema)
    .optional(),
  discoveryCollections: z
    .partialRecord(z.enum(discoveryCollectionKeys), discoveryCollectionSchema)
    .optional(),
  communityPhotos: z
    .object({
      visible: z.boolean(),
      order: z.number().int().min(0).max(100),
      limit: z.number().int().min(2).max(8),
      color: z.enum(["yellow", "pink", "cyan"]),
    })
    .optional(),
  aboutTeam: z
    .array(z.object({ name: z.string().trim().max(80), role: z.string().trim().max(100), image }))
    .max(3)
    .optional(),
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

export function sectionPaint(design: SectionDesign) {
  const paint = design.paint;
  const background = paint?.section ?? sectionPalette[design.background];
  const card = paint?.card ?? sectionPalette.paper;
  const sectionText = readableColor(background, paint?.text);
  const darkSurface = readableColor(background) === "#ffffff";
  const preferredHeading =
    paint?.heading ??
    (design.foreground === "auto" ? undefined : sectionPalette[design.foreground]);
  return {
    background,
    card,
    sectionText,
    cardText: readableColor(card, paint?.text),
    heading: readableColor(
      design.headingStyle === "banner" ? sectionPalette[design.accent] : background,
      preferredHeading,
    ),
    link: readableColor(
      design.headingStyle === "banner" ? sectionPalette[design.accent] : background,
      paint?.link,
    ),
    word: paint?.word ?? sectionPalette[design.wordColor],
    border: paint?.border ?? (darkSurface ? sectionPalette.paper : "#080808"),
    shadow: paint?.shadow ?? (darkSurface ? sectionPalette.cyan : "#080808"),
  };
}

export function productBuyLabel(design: HomepageDesign, productId: string) {
  return design.productBuyLabels?.[productId] ?? design.buyLabel ?? defaultBuyLabel;
}

const defaults = {
  hot: ["What's Hot", "HOT", "compact", "orange", "/hot", 4, 35, "circle", "open"],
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
    "Trending Right Now",
    "TRENDING",
    "horizontal",
    "lime",
    "/trending",
    3,
    25,
    "parallelogram",
    "rule",
  ],
  most_popular: ["More Finds", "EXPLORE", "compact", "pink", "/deals", 2, 10, "trapezoid", "open"],
  category_blocks: [
    "Shop by Category",
    "BROWSE",
    "categories",
    "cyan",
    "/categories",
    4,
    20,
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

const brandSectionSurfaces: Partial<
  Record<
    HomepageDesignKey,
    { background: SectionDesign["background"]; card: keyof typeof sectionPalette }
  >
> = {
  featured: { background: "pink", card: "yellow" },
  most_popular: { background: "ink", card: "lime" },
  category_blocks: { background: "orange", card: "paper" },
  editors_picks: { background: "yellow", card: "pink" },
  recently_added: { background: "cyan", card: "paper" },
};

export function sectionDefaults(
  section: HomepageSectionItem | typeof hotHomepageSection,
): SectionDesign {
  const [title, word, layout, accent, seeAll, limit, order, shape, headingStyle] =
    defaults[section.section_key];
  const surfaces = brandSectionSurfaces[section.section_key];
  return {
    ...(surfaces ? { paint: { card: sectionPalette[surfaces.card] } } : {}),
    title,
    subtitle: "",
    word,
    wordColor: section.section_key === "hot" ? "paper" : accent,
    opacity: 32,
    headingStyle,
    border: "fine",
    spacing: "standard",
    alignment: "left",
    accent,
    background: section.section_key === "hot" ? "red" : (surfaces?.background ?? "paper"),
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
    art: section.section_key === "hot" ? "fire" : "",
    artUrl: "",
    artPosition: "right",
    artSize: 56,
    cornerSticker:
      section.section_key === "hot" ? "fire" : section.section_key === "trending" ? "trending" : "",
    topicBadges: section.section_key === "featured",
    foreground: "auto",
    cardSize: "auto",
  };
}

export function readDesign(value: unknown): HomepageDesign {
  const result = homepageDesignSchema.safeParse(value);
  return result.success ? result.data : { sections: {}, categories: {}, contactEmail: "" };
}

export function rankProducts(
  products: ProductItem[],
  kind: "hot" | "trending",
  settings = defaultRanking,
) {
  return products
    .filter((item) => item.is_published && !settings.excluded.includes(item.id))
    .flatMap((item) => {
      const score = item.recent_engagement
        ? scoreEngagement(item.recent_engagement, settings, kind)
        : 0;
      return score > 0 ? [{ item, score }] : [];
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.item.sort_order - b.item.sort_order ||
        a.item.id.localeCompare(b.item.id),
    )
    .map(({ item }) => item);
}

export function designProducts(
  design: SectionDesign,
  products: ProductItem[],
  ranking?: RankingSettings,
) {
  const published = products.filter((product) => product.is_published);
  const byId = new Map(published.map((product) => [product.id, product]));
  const pinned = [...new Set(design.featured)].flatMap((id) => byId.get(id) ?? []);
  if (design.ordering === "manual") return pinned.slice(0, design.limit);
  if (design.source === "trending" || design.source === "hot") {
    const ranked = rankProducts(
      published.filter(({ id }) => !design.featured.includes(id)),
      design.source,
      ranking,
    );
    return [...pinned, ...ranked].slice(0, design.limit);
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
  const ordered = homepageDesignKeys
    .flatMap((key) => {
      const row =
        key === "hot"
          ? hotHomepageSection
          : sections.find((section) => section.section_key === key);
      const design = saved.sections[key] ?? (row ? sectionDefaults(row) : undefined);
      return design?.visible ? [{ key, design }] : [];
    })
    .sort((a, b) => a.design.order - b.design.order);

  // Reserve explicitly selected products for manual sections before filling automatic ones.
  const manualItems = new Map<(typeof ordered)[number]["key"], ProductItem[]>();
  const used = new Set<string>();
  for (const { key, design } of ordered) {
    if (design.layout === "categories" || design.ordering !== "manual") continue;
    const items = designProducts(
      design,
      published.filter(({ id }) => !used.has(id)),
      saved.ranking,
    );
    manualItems.set(key, items);
    for (const { id } of items) used.add(id);
  }

  const rankedItems = new Map<HomepageDesignKey, ProductItem[]>();
  for (const { key, design } of [...ordered].sort(
    (a, b) => Number(b.key === "hot") - Number(a.key === "hot"),
  )) {
    if (
      design.ordering !== "automatic" ||
      !["trending", "hot"].includes(design.source) ||
      design.layout === "categories"
    )
      continue;
    const items = designProducts(
      design,
      published.filter(({ id }) => !used.has(id)),
      saved.ranking,
    );
    rankedItems.set(key, items);
    for (const { id } of items) used.add(id);
  }

  return ordered
    .map(({ key, design }) => {
      if (design.layout === "categories") return { key, design, items: [] };
      const manual = manualItems.get(key) ?? rankedItems.get(key);
      if (manual) return { key, design, items: manual };

      const items = designProducts(
        design,
        published.filter(({ id }) => !used.has(id)),
        saved.ranking,
      );
      for (const { id } of items) used.add(id);
      return { key, design, items };
    })
    .filter(({ key, items }) => key !== "hot" || items.length > 0);
}
