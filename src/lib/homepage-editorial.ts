import { z } from "zod";
import { isAnnouncementDestination } from "./marquee";

export const articleLayouts = [
  "mixed",
  "overlay",
  "grid",
  "horizontal",
  "ranked",
  "compact",
] as const;
export const articleSources = ["latest", "popular", "trending", "manual"] as const;
const color = z.string().regex(/^#[a-f0-9]{6}$/i);

export const homeArticleSectionSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,50}$/),
  heading: z.string().trim().min(1).max(80),
  background: color,
  foreground: color,
  headingColor: color,
  layout: z.enum(articleLayouts),
  source: z.enum(articleSources),
  topic: z.string().trim().max(60),
  featured: z.array(z.uuid()).max(24),
  limit: z.number().int().min(1).max(12),
  order: z.number().int().min(0).max(100),
  visible: z.boolean(),
  badges: z.boolean(),
  stickers: z.boolean(),
  seeAll: z.string().trim().max(900).refine(isAnnouncementDestination),
});
export type HomeArticleSection = z.infer<typeof homeArticleSectionSchema>;

export function newArticleSection(id: string): HomeArticleSection {
  return {
    id,
    heading: "What's the Tea?",
    background: "#101216",
    foreground: "#fffdf8",
    headingColor: "#ff3e46",
    layout: "mixed",
    source: "latest",
    topic: "",
    featured: [],
    limit: 4,
    order: 15,
    visible: true,
    badges: true,
    stickers: true,
    seeAll: "/articles",
  };
}

export const adFormats = {
  banner: ["320x50", "320x100", "468x60", "728x90"],
  rectangle: ["250x250", "300x250", "336x280"],
} as const;
const sizeOptions = [...adFormats.banner, ...adFormats.rectangle] as const;
export const adLocations = [
  "homepage",
  "article",
  "category",
  "discovery",
  "community",
  "sidebar",
] as const;
export const adTypes = ["internal", "affiliate", "sponsor", "adsense"] as const;
export const adPlacementSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]{1,50}$/),
    label: z.string().trim().max(100),
    type: z.enum(adTypes),
    location: z.enum(adLocations),
    format: z.enum(["banner", "rectangle"]),
    sizes: z.array(z.enum(sizeOptions)).min(1).max(4),
    image: z
      .string()
      .trim()
      .max(1200)
      .refine(
        (value) =>
          !value ||
          /^storage:products\/editorial\/[a-f0-9-]{36}\.(jpg|png|webp|gif|avif)$/.test(value) ||
          (value.startsWith("https://") && isAnnouncementDestination(value)),
        "Use an HTTPS or uploaded image.",
      ),
    destination: z.string().trim().max(900).refine(isAnnouncementDestination),
    publisher: z.string().regex(/^$|^ca-pub-[0-9]{16}$/),
    adUnit: z.string().regex(/^$|^[0-9]{1,20}$/),
    startsAt: z.iso.datetime().or(z.literal("")),
    endsAt: z.iso.datetime().or(z.literal("")),
    order: z.number().int().min(0).max(100),
    enabled: z.boolean(),
  })
  .refine(
    (ad) => !ad.startsAt || !ad.endsAt || ad.startsAt < ad.endsAt,
    "The end must follow the start.",
  );

export type AdPlacement = z.infer<typeof adPlacementSchema>;
export function newAdPlacement(id: string): AdPlacement {
  return {
    id,
    label: "",
    type: "internal",
    location: "homepage",
    format: "banner",
    sizes: [...adFormats.banner],
    image: "",
    destination: "",
    publisher: "",
    adUnit: "",
    startsAt: "",
    endsAt: "",
    order: 25,
    enabled: false,
  };
}

export function isActiveAd(ad: AdPlacement, now: string) {
  return (
    ad.enabled &&
    ad.type !== "adsense" &&
    !!ad.image &&
    !!ad.destination &&
    !!ad.label &&
    (!ad.startsAt || ad.startsAt <= now) &&
    (!ad.endsAt || ad.endsAt > now)
  );
}
